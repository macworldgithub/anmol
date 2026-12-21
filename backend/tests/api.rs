//! End-to-end API tests against a throwaway MongoDB database (needs mongod on MONGODB_URI, default localhost).
//! Each test seeds its own database from `seed/*.json` and drops it at the end.

use std::sync::Arc;

use axum::{
    Router,
    body::Body,
    http::{Method, Request, StatusCode, header},
};
use eventdesk_api::{config::Config, db, routes, seed, state::AppState};
use http_body_util::BodyExt;
use serde_json::{Value, json};
use tower::ServiceExt;

struct T {
    app: Router,
    st: AppState,
    cookie: String,
    csrf: String,
}

const PW: &str = "eventdesk-demo-2026";
const SAM: &str = "sam.rivera@eventdesk.example"; // Sales Team (the reference user)
const ALI: &str = "ali.raza@eventdesk.example"; // Admin

/// Test databases are named `eventdesk_test_<pid>_<random>`. A failed test can't drop its database
/// (the panic skips `done`), so the first test of each run drops leftovers from earlier processes.
async fn cleanup_stale(any: &mongodb::Database) {
    static ONCE: tokio::sync::OnceCell<()> = tokio::sync::OnceCell::const_new();
    ONCE.get_or_init(|| async {
        let mine = format!("eventdesk_test_{}_", std::process::id());
        let client = any.client();
        for name in client.list_database_names().await.unwrap_or_default() {
            if name.starts_with("eventdesk_test_") && !name.starts_with(&mine) {
                let _ = client.database(&name).drop().await;
            }
        }
    })
    .await;
}

impl T {
    async fn new(email: &str) -> T {
        unsafe { std::env::set_var("TODAY", "2026-12-08") };
        let mut cfg = Config::from_env();
        cfg.db_name = format!(
            "eventdesk_test_{}_{}",
            std::process::id(),
            &eventdesk_api::auth::random_token()[..12]
        );
        let database = db::connect(&cfg.mongodb_uri, &cfg.db_name)
            .await
            .expect("mongod running");
        cleanup_stale(&database).await;
        db::ensure_indexes(&database).await.unwrap();
        let st = AppState {
            db: database,
            cfg: Arc::new(cfg),
        };
        seed::run(
            &st,
            std::path::Path::new(concat!(env!("CARGO_MANIFEST_DIR"), "/seed")),
            false,
        )
        .await
        .unwrap();
        let app = routes::app(st.clone());
        let mut t = T {
            app,
            st,
            cookie: String::new(),
            csrf: String::new(),
        };
        t.login(email).await;
        t
    }
    async fn login(&mut self, email: &str) {
        let req = Request::post("/api/v1/session")
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(
                json!({ "email": email, "password": PW }).to_string(),
            ))
            .unwrap();
        let res = self.app.clone().oneshot(req).await.unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let c = res
            .headers()
            .get(header::SET_COOKIE)
            .unwrap()
            .to_str()
            .unwrap()
            .split(';')
            .next()
            .unwrap()
            .to_string();
        let body: Value =
            serde_json::from_slice(&res.into_body().collect().await.unwrap().to_bytes()).unwrap();
        self.cookie = c;
        self.csrf = body["csrf_token"].as_str().unwrap().to_string();
    }
    async fn call(&self, m: Method, path: &str, body: Option<Value>) -> (StatusCode, Value) {
        let mut b = Request::builder()
            .method(m)
            .uri(format!("/api/v1{path}"))
            .header(header::COOKIE, &self.cookie)
            .header("x-csrf-token", &self.csrf);
        if body.is_some() {
            b = b.header(header::CONTENT_TYPE, "application/json");
        }
        let req = b
            .body(
                body.map(|v| Body::from(v.to_string()))
                    .unwrap_or_else(Body::empty),
            )
            .unwrap();
        let res = self.app.clone().oneshot(req).await.unwrap();
        let s = res.status();
        let bytes = res.into_body().collect().await.unwrap().to_bytes();
        (
            s,
            if bytes.is_empty() {
                Value::Null
            } else {
                serde_json::from_slice(&bytes).unwrap_or(Value::Null)
            },
        )
    }
    /// Multipart upload of one file; returns the status.
    async fn upload(&self, path: &str, filename: &str, ct: &str, bytes: &[u8]) -> StatusCode {
        let boundary = "XBOUNDARYX";
        let mut body = format!(
            "--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{filename}\"\r\nContent-Type: {ct}\r\n\r\n"
        )
        .into_bytes();
        body.extend_from_slice(bytes);
        body.extend_from_slice(format!("\r\n--{boundary}--\r\n").as_bytes());
        let req = Request::post(format!("/api/v1{path}"))
            .header(header::COOKIE, &self.cookie)
            .header("x-csrf-token", &self.csrf)
            .header(
                header::CONTENT_TYPE,
                format!("multipart/form-data; boundary={boundary}"),
            )
            .body(Body::from(body))
            .unwrap();
        self.app.clone().oneshot(req).await.unwrap().status()
    }

    async fn get(&self, p: &str) -> Value {
        let (s, v) = self.call(Method::GET, p, None).await;
        assert_eq!(s, StatusCode::OK, "GET {p}: {v}");
        v
    }
    /// Values for the Offsite Location fields the event form requires (like the client's Tripleseat).
    async fn offsite_info(&self) -> Vec<Value> {
        let lk = self.get("/lookups").await;
        [
            "Offsite Location Name",
            "Offsite Location Address",
            "Offsite Location Contact",
            "Offsite Location Phone",
        ]
        .iter()
        .map(|n| {
            let f = lk["custom_fields"]
                .as_array()
                .unwrap()
                .iter()
                .find(|f| f["record_type"] == "event" && f["name"] == *n)
                .unwrap();
            json!({ "custom_field_id": f["id"], "value": format!("Test {n}") })
        })
        .collect()
    }
    /// Another signed-in user on the same app and database.
    async fn other(&self, email: &str) -> T {
        let mut o = T {
            app: self.app.clone(),
            st: self.st.clone(),
            cookie: String::new(),
            csrf: String::new(),
        };
        o.login(email).await;
        o
    }

    async fn done(self) {
        self.st.db.drop().await.unwrap();
    }
}

fn lead_body() -> Value {
    json!({
        "first_name": "Test", "last_name": "Person", "email_address": "test.person@example.com", "phone_number": "(312) 555-0000",
        "event_style": "onpremise", "event_date": "2027-05-01", "start_time": "18:00", "end_time": "23:00",
        "event_description": "Wedding", "guest_count": 150, "additional_information": "Typed by a customer"
    })
}

#[tokio::test]
async fn auth_and_csrf() {
    let t = T::new(SAM).await;
    let (s, _) = t.call(Method::GET, "/session", None).await;
    assert_eq!(s, StatusCode::OK);
    // Missing CSRF header is rejected.
    let req = Request::post("/api/v1/leads")
        .header(header::COOKIE, &t.cookie)
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(lead_body().to_string()))
        .unwrap();
    assert_eq!(
        t.app.clone().oneshot(req).await.unwrap().status(),
        StatusCode::FORBIDDEN
    );
    // No cookie -> 401
    let req = Request::get("/api/v1/leads").body(Body::empty()).unwrap();
    assert_eq!(
        t.app.clone().oneshot(req).await.unwrap().status(),
        StatusCode::UNAUTHORIZED
    );
    // Logout ends the session.
    let (s, _) = t.call(Method::DELETE, "/session", None).await;
    assert_eq!(s, StatusCode::NO_CONTENT);
    let (s, _) = t.call(Method::GET, "/session", None).await;
    assert_eq!(s, StatusCode::UNAUTHORIZED);
    t.done().await;
}

#[tokio::test]
async fn lists_match_seed() {
    let t = T::new(SAM).await;
    assert_eq!(t.get("/leads").await["total"], 100);
    assert_eq!(
        t.get("/leads").await["results"].as_array().unwrap().len(),
        20
    );
    assert_eq!(t.get("/events?view=all").await["total"], 174);
    assert_eq!(t.get("/bookings?view=all").await["total"], 154);
    assert_eq!(t.get("/contacts").await["total"], 72);
    assert_eq!(t.get("/accounts").await["total"], 69);
    let e = t.get("/events?date=2026-12-12").await;
    assert_eq!(e["total"], 4);
    assert_eq!(
        t.get("/events?status=closed&date_from=2026-12-01&date_to=2026-12-13&view=range")
            .await["results"][0]["status"],
        "closed"
    );
    t.done().await;
}

#[tokio::test]
async fn lead_lifecycle_is_stored() {
    let t = T::new(SAM).await;
    let (s, bad) = t
        .call(Method::POST, "/leads", Some(json!({ "first_name": "" })))
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(bad["error"]["fields"]["first_name"], "can't be blank");

    let (s, l) = t.call(Method::POST, "/leads", Some(lead_body())).await;
    assert_eq!(s, StatusCode::CREATED, "{l}");
    let id = l["id"].as_i64().unwrap();
    assert_eq!(l["owner"]["name"], "Sam Rivera");
    // Stored in MongoDB
    let d =
        t.st.db
            .collection::<bson::Document>("leads")
            .find_one(bson::doc! { "id": id })
            .await
            .unwrap()
            .unwrap();
    assert_eq!(
        d.get_str("additional_information").unwrap(),
        "Typed by a customer"
    );

    let mut upd = lead_body();
    upd["guest_count"] = json!(175);
    let (s, l2) = t
        .call(Method::PUT, &format!("/leads/{id}"), Some(upd))
        .await;
    assert_eq!(s, StatusCode::OK);
    assert_eq!(l2["guest_count"], 175);
    let log = t.get(&format!("/leads/{id}/activities")).await;
    assert!(
        log.as_array()
            .unwrap()
            .iter()
            .any(|a| a["summary"].as_str().unwrap().contains("Guest count")),
        "{log}"
    );

    let (s, n) = t
        .call(
            Method::POST,
            &format!("/leads/{id}/notes"),
            Some(json!({ "body": "Called back" })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED, "{n}");
    assert_eq!(t.get(&format!("/leads/{id}")).await["notes_count"], 1);

    let (s, c) = t
        .call(
            Method::POST,
            &format!("/leads/{id}/convert"),
            Some(json!({ "to": "booking" })),
        )
        .await;
    assert_eq!(s, StatusCode::OK, "{c}");
    let ev = t.get(&format!("/events/{}", c["event_id"])).await;
    assert_eq!(ev["guest_count"], 175);
    assert_eq!(ev["contact"]["name"], "Test Person");
    assert_eq!(ev["booking"]["id"], c["booking_id"]);
    assert_eq!(
        t.get(&format!("/leads/{id}")).await["status"],
        "converted_booking"
    );
    let (s, _) = t
        .call(
            Method::POST,
            &format!("/leads/{id}/convert"),
            Some(json!({ "to": "contact" })),
        )
        .await;
    assert_eq!(s, StatusCode::CONFLICT);
    // 15 seeded converted leads + this one
    assert_eq!(t.get("/leads?view=converted_bookings").await["total"], 16);
    t.done().await;
}

#[tokio::test]
async fn event_rules() {
    let t = T::new(SAM).await;
    let info = t.offsite_info().await;
    // New event without a booking creates one.
    let (s, e) = t
        .call(Method::POST, "/events", Some(json!({ "name": "Test Dinner", "event_date": "2027-02-14", "start_time": "18:00", "end_time": "22:00", "status": "prospect", "event_style": "onpremise", "contact_ids": [602], "room_ids": [2], "guest_count": 80, "actual_amount": 450000, "grand_total": 480000, "custom_field_values": info })))
        .await;
    assert_eq!(s, StatusCode::CREATED, "{e}");
    let bid = e["booking"]["id"].as_i64().unwrap();
    let b = t.get(&format!("/bookings/{bid}")).await;
    assert_eq!(b["totals"]["total_actual_amount"], 450000);
    assert_eq!(b["start_date"], "2027-02-14");
    assert_eq!(b["account"]["name"], "Sara Malik");
    // Status change goes to the status history.
    let id = e["id"].as_i64().unwrap();
    let (s, _) = t
        .call(
            Method::POST,
            &format!("/events/{id}/status"),
            Some(json!({ "status": "definite" })),
        )
        .await;
    assert_eq!(s, StatusCode::OK);
    let h = t
        .get(&format!("/events/{id}/activities?status_only=true"))
        .await;
    assert!(
        h.as_array()
            .unwrap()
            .iter()
            .any(|a| a["summary"] == "changed status from Prospect to Definite"),
        "{h}"
    );
    // Bad references are rejected.
    let (s, v) = t
        .call(
            Method::POST,
            "/events",
            Some(json!({ "name": "X", "event_date": "2027-02-14", "start_time": "18:00", "end_time": "22:00", "room_ids": [2], "contact_ids": [999999], "custom_field_values": info })),
        )
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY, "{v}");
    assert_eq!(
        v["error"]["fields"]["contact_ids"], "refers to a record that does not exist",
        "{v}"
    );
    // Closed events are locked for non-admins (event 1009 is closed).
    let ev = t.get("/events/1009").await;
    let (s, _) = t.call(Method::PUT, "/events/1009", Some(ev.clone())).await;
    assert_eq!(s, StatusCode::FORBIDDEN);
    // Payments
    let (s, _) = t
        .call(
            Method::POST,
            &format!("/events/{id}/payments"),
            Some(json!({ "amount": 100000, "payment_method": "Cash" })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED);
    let p = t.get(&format!("/events/{id}/payments")).await;
    assert_eq!(p["total_outstanding"], 380000);
    // Room conflict: same room, overlapping time.
    let (_, e2) = t.call(Method::POST, "/events", Some(json!({ "name": "Clash", "event_date": "2027-02-14", "start_time": "20:00", "end_time": "23:00", "event_style": "onpremise", "room_ids": [2], "contact_ids": [602], "custom_field_values": info }))).await;
    let c = t.get(&format!("/events/{}/conflicts", e2["id"])).await;
    assert_eq!(c[0]["id"], id);
    t.done().await;
}

#[tokio::test]
async fn lost_reason_and_new_style_values() {
    let t = T::new(SAM).await;
    let lk = t.get("/lookups").await;
    let field = |name: &str| {
        lk["custom_fields"]
            .as_array()
            .unwrap()
            .iter()
            .find(|f| f["record_type"] == "event" && f["name"] == name)
            .cloned()
            .unwrap()
    };
    let appetizer = field("Appetizer");
    let fid = appetizer["id"].as_i64().unwrap();
    let reason = lk["picklists"]
        .as_array()
        .unwrap()
        .iter()
        .find(|p| p["kind"] == "lost_reason")
        .map(|p| p["id"].as_i64().unwrap())
        .unwrap();
    let info = t.offsite_info().await;
    let base = json!({ "name": "Style Check", "event_date": "2027-03-06", "start_time": "18:00", "end_time": "22:00", "event_style": "onpremise", "contact_ids": [602], "room_ids": [2], "custom_field_values": info });

    // On-Premise needs a room ("Area(s)"), like Tripleseat; off-site styles don't.
    let mut no_room = base.clone();
    no_room["room_ids"] = json!([]);
    let (s, v) = t.call(Method::POST, "/events", Some(no_room.clone())).await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY, "{v}");
    assert!(v["error"]["fields"]["room_ids"].is_string(), "{v}");
    no_room["event_style"] = json!("pickup");
    let (s, v) = t.call(Method::POST, "/events", Some(no_room)).await;
    assert_eq!(s, StatusCode::CREATED, "{v}");

    // Lost needs a reason (on create, on edit and on a status change).
    let mut lost = base.clone();
    lost["status"] = json!("lost");
    let (s, v) = t.call(Method::POST, "/events", Some(lost.clone())).await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY, "{v}");
    assert!(v["error"]["fields"]["lost_reason_id"].is_string(), "{v}");
    lost["lost_reason_id"] = json!(999999);
    let (s, _) = t.call(Method::POST, "/events", Some(lost.clone())).await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    lost["lost_reason_id"] = json!(reason);
    lost["lost_reason_details"] = json!("Booked another caterer");
    let (s, v) = t.call(Method::POST, "/events", Some(lost)).await;
    assert_eq!(s, StatusCode::CREATED, "{v}");
    assert_eq!(v["lost_reason_id"], reason);

    // A Style of Service value that is not in the list yet ("+ Add New Value") is saved and becomes an option.
    let mut ev = base.clone();
    ev["status"] = json!("prospect");
    ev["custom_field_values"]
        .as_array_mut()
        .unwrap()
        .push(json!({ "custom_field_id": fid, "value": ["Buffet", "  Live   Tandoor  "] }));
    let (s, v) = t.call(Method::POST, "/events", Some(ev)).await;
    assert_eq!(s, StatusCode::CREATED, "{v}");
    let id = v["id"].as_i64().unwrap();
    let opts = |lk: &Value| {
        lk["custom_fields"]
            .as_array()
            .unwrap()
            .iter()
            .find(|f| f["id"] == fid)
            .unwrap()["options"]
            .as_array()
            .unwrap()
            .iter()
            .map(|o| o.as_str().unwrap().to_string())
            .collect::<Vec<_>>()
    };
    let after = opts(&t.get("/lookups").await);
    assert_eq!(
        after.len(),
        appetizer["options"].as_array().unwrap().len() + 1
    );
    assert_eq!(after.last().unwrap(), "Live Tandoor");
    // Saving it again (any case) doesn't add it twice; a status change to lost without a reason is refused.
    let mut again = t.get(&format!("/events/{id}")).await;
    let mut values = info.clone();
    values.push(json!({ "custom_field_id": fid, "value": ["live tandoor"] }));
    again["custom_field_values"] = json!(values);
    let (s, _) = t
        .call(Method::PUT, &format!("/events/{id}"), Some(again))
        .await;
    assert_eq!(s, StatusCode::OK);
    assert_eq!(opts(&t.get("/lookups").await).len(), after.len());
    let (s, _) = t
        .call(
            Method::POST,
            &format!("/events/{id}/status"),
            Some(json!({ "status": "lost" })),
        )
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    t.done().await;
}

/// The event form refuses what the client's Tripleseat refuses ("Please check the following issue(s)"), all at once.
#[tokio::test]
async fn event_form_required_fields() {
    let t = T::new(SAM).await;
    let info = t.offsite_info().await;
    let (s, v) = t
        .call(
            Method::POST,
            "/events",
            Some(json!({ "name": " ", "event_date": "", "event_style": "onpremise" })),
        )
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY, "{v}");
    let f = &v["error"]["fields"];
    for k in [
        "name",
        "event_date",
        "start_time",
        "end_time",
        "room_ids",
        "account",
        "contact_ids",
        "Offsite Location Name",
        "Offsite Location Address",
        "Offsite Location Contact",
        "Offsite Location Phone",
    ] {
        assert!(f[k].is_string(), "{k} missing in {v}");
    }
    assert_eq!(f["Offsite Location Phone"], "must be filled out");
    assert_eq!(f["contact_ids"], "must be selected");

    // A contact without an account (older records; new contacts always get one): "Account must be selected".
    let (s, c) = t
        .call(
            Method::POST,
            "/contacts",
            Some(json!({ "first_name": "No", "last_name": "Account" })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED, "{c}");
    t.st.db
        .collection::<bson::Document>("contacts")
        .update_one(
            bson::doc! { "id": c["id"].as_i64().unwrap() },
            bson::doc! { "$set": { "account_id": null } },
        )
        .await
        .unwrap();
    let full = json!({ "name": "Req Check", "event_date": "2027-04-10", "start_time": "18:00", "end_time": "22:00", "event_style": "onpremise", "room_ids": [2], "contact_ids": [c["id"]], "custom_field_values": info });
    let (s, v) = t.call(Method::POST, "/events", Some(full.clone())).await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY, "{v}");
    assert_eq!(v["error"]["fields"]["account"], "must be selected", "{v}");
    assert!(v["error"]["fields"]["contact_ids"].is_null(), "{v}");

    // Drop-Off: one time, no room; the off-site Street Address counts as the location address.
    let mut drop = full.clone();
    drop["contact_ids"] = json!([602]);
    drop["event_style"] = json!("dropoff");
    drop["room_ids"] = json!([]);
    drop["end_time"] = Value::Null;
    drop["offsite_address"] = json!({ "address1": "1 Test St", "address2": "", "city": "Testville", "state": "", "zip_code": "", "country": "", "address_type": "" });
    drop["custom_field_values"] = json!(
        info.iter()
            .filter(|x| x["value"] != "Test Offsite Location Address")
            .cloned()
            .collect::<Vec<_>>()
    );
    let (s, v) = t.call(Method::POST, "/events", Some(drop.clone())).await;
    assert_eq!(s, StatusCode::CREATED, "{v}");

    // An edit is checked too: clearing a required field is refused.
    let mut ed = t.get(&format!("/events/{}", v["id"])).await;
    ed["custom_field_values"] = json!([]);
    let (s, v) = t
        .call(Method::PUT, &format!("/events/{}", ed["id"]), Some(ed))
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY, "{v}");
    assert_eq!(
        v["error"]["fields"]["Offsite Location Name"], "must be filled out",
        "{v}"
    );
    t.done().await;
}

#[tokio::test]
async fn admin_can_edit_closed_and_directory() {
    let t = T::new(ALI).await;
    let mut ev = t.get("/events/1009").await;
    ev["guest_count"] = json!(210);
    ev["custom_field_values"] = json!(t.offsite_info().await);
    let (s, v) = t.call(Method::PUT, "/events/1009", Some(ev)).await;
    assert_eq!(s, StatusCode::OK, "{v}");
    let mut c = t.get("/contacts/602").await;
    c["title"] = json!("Manager");
    let (s, v) = t.call(Method::PUT, "/contacts/602", Some(c)).await;
    assert_eq!(s, StatusCode::OK, "{v}");
    t.done().await;
}

#[tokio::test]
async fn directory_permissions_and_create() {
    let t = T::new(SAM).await;
    let c = t.get("/contacts/602").await;
    let (s, v) = t.call(Method::PUT, "/contacts/602", Some(c)).await;
    assert_eq!(s, StatusCode::FORBIDDEN);
    assert_eq!(
        v["error"]["message"],
        "You don't have permission to complete that action."
    );
    let (s, c) = t
        .call(Method::POST, "/contacts", Some(json!({ "first_name": "Nia", "last_name": "Cole", "email_addresses": [{ "address": "nia@example.com" }], "account": { "name": "Cole Family" } })))
        .await;
    assert_eq!(s, StatusCode::CREATED, "{c}");
    assert_eq!(c["account"]["name"], "Cole Family");
    let (s, a) = t
        .call(
            Method::POST,
            "/accounts",
            Some(json!({ "name": "Acme Events", "websites": [{ "url": "acme.example" }] })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED, "{a}");
    t.done().await;
}

#[tokio::test]
async fn tasks_drafts_search_recent_public_form() {
    let t = T::new(SAM).await;
    let (s, task) = t.call(Method::POST, "/tasks", Some(json!({ "body": "Call caterer", "due_date": "2026-12-10", "subject_type": "event", "subject_id": 1009 }))).await;
    assert_eq!(s, StatusCode::CREATED, "{task}");
    assert_eq!(t.get("/tasks").await["total"], 1);
    let (s, _) = t
        .call(
            Method::POST,
            &format!("/tasks/{}/complete", task["id"]),
            None,
        )
        .await;
    assert_eq!(s, StatusCode::OK);
    assert_eq!(t.get("/tasks?view=complete").await["total"], 1);
    assert_eq!(
        t.get("/events/1009/tasks").await.as_array().unwrap().len(),
        1
    );

    // Autosave: whatever is typed is kept per user and form.
    let (s, _) = t
        .call(
            Method::PUT,
            "/draft_recovery",
            Some(json!({ "key": "/leads/new", "data": { "first_name": "Half typed" } })),
        )
        .await;
    assert_eq!(s, StatusCode::NO_CONTENT);
    assert_eq!(
        t.get("/draft_recovery?key=/leads/new").await["data"]["first_name"],
        "Half typed"
    );

    assert!(
        !t.get("/search?q=oakwood")
            .await
            .as_array()
            .unwrap()
            .is_empty()
    );
    t.get("/accounts/506").await;
    assert_eq!(t.get("/recent_views").await[0]["to"], "/accounts/506");

    // Public lead form: no session, round-robin owner, owner notified.
    let req = Request::post("/api/v1/lead_forms/demo-lead-form/submit")
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(lead_body().to_string()))
        .unwrap();
    let res = t.app.clone().oneshot(req).await.unwrap();
    assert_eq!(res.status(), StatusCode::CREATED);
    let v: Value =
        serde_json::from_slice(&res.into_body().collect().await.unwrap().to_bytes()).unwrap();
    let l = t.get(&format!("/leads/{}", v["id"])).await;
    assert_eq!(l["owner"]["name"], "Hassan Ali");
    assert_eq!(l["lead_form"]["id"], 1);
    t.done().await;
}

#[tokio::test]
async fn dashboard_matches_replica() {
    let t = T::new(SAM).await;
    let d = t.get("/dashboard").await;
    assert_eq!(
        d["incoming_leads"]["series"]["counts"],
        json!([4, 7, 7, 1, 3, 0, 3])
    );
    assert_eq!(d["incoming_leads"]["total"], 25);
    assert_eq!(d["incoming_leads"]["events_from_leads"], 15);
    assert_eq!(d["incoming_leads"]["forecasted_revenue"], 13582751);
    assert_eq!(
        d["upcoming_events"]["series"]["counts"],
        json!([1, 1, 1, 4, 2, 0, 0])
    );
    assert_eq!(d["upcoming_events"]["total"], 9);
    assert_eq!(d["upcoming_events"]["expected_revenue"], 1369700);
    assert_eq!(d["sales_goal"]["goal"], 32067700);
    assert_eq!(
        d["mini_calendar"]["2026-12-12"],
        json!({ "closed": 3, "definite": 1 })
    );
    let c = t.get("/calendar?from=2026-12-01&to=2026-12-31").await;
    assert_eq!(c["holidays"].as_array().unwrap().len(), 2);
    assert_eq!(c["blocked_dates"], json!(["2026-12-25"]));
    t.done().await;
}

#[tokio::test]
async fn documents_discussions_files() {
    let t = T::new(SAM).await;
    let docs = t.get("/events/1009/documents").await;
    assert_eq!(docs.as_array().unwrap().len(), 5);
    let (s, d) = t
        .call(
            Method::POST,
            "/events/1009/documents",
            Some(json!({ "name": "Floor Plan" })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED);
    let (s, d2) = t
        .call(Method::POST, &format!("/documents/{}/share", d["id"]), None)
        .await;
    assert_eq!(s, StatusCode::OK);
    assert_eq!(d2["shared"], true);

    assert_eq!(
        t.get("/events/1009/discussions?audience=guest")
            .await
            .as_array()
            .unwrap()
            .len(),
        4
    );
    let (s, disc) = t.call(Method::POST, "/discussions", Some(json!({ "subject": "Menu question", "body": "Can we add dessert?", "subject_type": "event", "subject_id": 1009 }))).await;
    assert_eq!(s, StatusCode::CREATED, "{disc}");
    let (s, _) = t
        .call(
            Method::POST,
            &format!("/discussions/{}/messages", disc["id"]),
            Some(json!({ "body": "Yes" })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED);
    let full = t.get(&format!("/discussions/{}", disc["id"])).await;
    assert_eq!(full["messages"].as_array().unwrap().len(), 2);
    assert_eq!(full["message_count"], 2);
    assert_eq!(t.get("/discussions?folder=sent").await["total"], 1);

    // Multipart upload into GridFS, then download the same bytes.
    let boundary = "XBOUNDARYX";
    let body = format!(
        "--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"menu.txt\"\r\nContent-Type: text/plain\r\n\r\nhello menu\r\n--{boundary}--\r\n"
    );
    let req = Request::post("/api/v1/events/1009/files")
        .header(header::COOKIE, &t.cookie)
        .header("x-csrf-token", &t.csrf)
        .header(
            header::CONTENT_TYPE,
            format!("multipart/form-data; boundary={boundary}"),
        )
        .body(Body::from(body))
        .unwrap();
    let res = t.app.clone().oneshot(req).await.unwrap();
    assert_eq!(res.status(), StatusCode::CREATED);
    let files = t.get("/events/1009/files").await;
    let fid = files[0]["id"].as_i64().unwrap();
    let req = Request::get(format!("/api/v1/files/{fid}"))
        .header(header::COOKIE, &t.cookie)
        .body(Body::empty())
        .unwrap();
    let res = t.app.clone().oneshot(req).await.unwrap();
    assert_eq!(res.status(), StatusCode::OK);
    assert_eq!(
        &res.into_body().collect().await.unwrap().to_bytes()[..],
        b"hello menu"
    );
    // Disallowed type
    let bad = format!(
        "--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"x.exe\"\r\nContent-Type: application/x-msdownload\r\n\r\nMZ\r\n--{boundary}--\r\n"
    );
    let req = Request::post("/api/v1/events/1009/files")
        .header(header::COOKIE, &t.cookie)
        .header("x-csrf-token", &t.csrf)
        .header(
            header::CONTENT_TYPE,
            format!("multipart/form-data; boundary={boundary}"),
        )
        .body(Body::from(bad))
        .unwrap();
    assert_eq!(
        t.app.clone().oneshot(req).await.unwrap().status(),
        StatusCode::UNPROCESSABLE_ENTITY
    );
    t.done().await;
}

#[tokio::test]
async fn settings_read_for_all_write_for_admins() {
    let sam = T::new(SAM).await;
    assert_eq!(
        sam.get("/settings/records/menu")
            .await
            .as_array()
            .unwrap()
            .len(),
        10
    );
    assert_eq!(
        sam.get("/settings/records/library_file?folder=General")
            .await
            .as_array()
            .unwrap()
            .len(),
        8
    );
    assert_eq!(
        sam.get("/settings/custom_fields?record_type=event")
            .await
            .as_array()
            .unwrap()
            .len(),
        27
    );
    assert_eq!(
        sam.get("/settings/users?role=Admin")
            .await
            .as_array()
            .unwrap()
            .len(),
        2
    );
    assert!(
        sam.get("/settings/config/blackout_dates").await["dates"]
            .as_array()
            .unwrap()
            .len()
            > 10
    );
    let (s, _) = sam
        .call(
            Method::POST,
            "/settings/records/menu",
            Some(json!({ "name": "Soups" })),
        )
        .await;
    assert_eq!(s, StatusCode::FORBIDDEN);
    sam.done().await;

    let ali = T::new(ALI).await;
    let (s, m) = ali
        .call(
            Method::POST,
            "/settings/records/menu",
            Some(json!({ "name": "Soups" })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED, "{m}");
    assert_eq!(m["position"], 11);
    let (s, _) = ali
        .call(
            Method::POST,
            "/settings/picklists/event_type",
            Some(json!({ "name": "Graduation" })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED);
    let (s, dup) = ali
        .call(
            Method::POST,
            "/settings/picklists/event_type",
            Some(json!({ "name": "Graduation" })),
        )
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY, "{dup}");
    let (s, _) = ali
        .call(
            Method::POST,
            "/settings/rooms",
            Some(json!({ "name": "Garden" })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED);
    let (s, _) = ali.call(Method::DELETE, "/settings/rooms/2", None).await; // Banquets has upcoming events
    assert_eq!(s, StatusCode::CONFLICT);
    let (s, v) = ali
        .call(
            Method::PUT,
            "/settings/config/direct_book",
            Some(json!({ "deposit_percentage": 50 })),
        )
        .await;
    assert_eq!(s, StatusCode::OK, "{v}");
    assert_eq!(
        ali.get("/settings/config/direct_book").await["deposit_percentage"],
        50
    );
    let (s, _) = ali
        .call(
            Method::PUT,
            "/settings/config/direct_book",
            Some(json!({ "$where": 1 })),
        )
        .await;
    assert_eq!(s, StatusCode::BAD_REQUEST);
    let (s, nu) = ali
        .call(Method::POST, "/settings/users", Some(json!({ "first_name": "New", "last_name": "Hire", "email": "new.hire@eventdesk.example", "role": "Sales Team", "password": "long-enough-pw" })))
        .await;
    assert_eq!(s, StatusCode::CREATED, "{nu}");
    let (s, _) = ali
        .call(
            Method::POST,
            "/settings/custom_fields",
            Some(json!({ "record_type": "lead", "name": "Budget", "field_type": "currency" })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED);
    ali.done().await;
}

#[tokio::test]
async fn reports_and_csv() {
    let t = T::new(SAM).await;
    let r = t
        .get("/reports/run/events?date_from=2026-12-12&date_to=2026-12-12")
        .await;
    assert_eq!(r["rows"].as_array().unwrap().len(), 4);
    let s = t
        .get("/reports/run/leads_by_source?date_from=2026-12-01&date_to=2026-12-07")
        .await;
    assert_eq!(s["totals"]["count"], 25);
    let req = Request::get("/api/v1/exports/events.csv?date_from=2026-12-12&date_to=2026-12-12")
        .header(header::COOKIE, &t.cookie)
        .body(Body::empty())
        .unwrap();
    let res = t.app.clone().oneshot(req).await.unwrap();
    assert_eq!(res.status(), StatusCode::OK);
    assert!(
        res.headers()[header::CONTENT_TYPE]
            .to_str()
            .unwrap()
            .starts_with("text/csv")
    );
    let body =
        String::from_utf8(res.into_body().collect().await.unwrap().to_bytes().to_vec()).unwrap();
    assert_eq!(body.lines().count(), 5);
    let (s, sr) = t.call(Method::POST, "/reports/saved", Some(json!({ "report": "events", "name": "This week", "params": { "range": "this_week" } }))).await;
    assert_eq!(s, StatusCode::CREATED, "{sr}");
    assert_eq!(t.get("/reports/saved").await.as_array().unwrap().len(), 1);
    t.done().await;
}

#[tokio::test]
async fn hardening_saved_filters_menu_selections() {
    let t = T::new("sam.rivera@eventdesk.example").await;

    // Security headers on every response, CSP included.
    let res = t
        .app
        .clone()
        .oneshot(Request::get("/api/v1/health").body(Body::empty()).unwrap())
        .await
        .unwrap();
    let csp = res.headers()[header::CONTENT_SECURITY_POLICY]
        .to_str()
        .unwrap();
    assert!(csp.contains("default-src 'self'") && csp.contains("frame-ancestors 'self'"));
    assert_eq!(res.headers()[header::X_CONTENT_TYPE_OPTIONS], "nosniff");

    // JSON bodies over 1 MiB are refused before reaching a handler.
    let big = "x".repeat(1024 * 1024 + 10);
    let (s, _) = t
        .call(
            Method::POST,
            "/events/1011/notes",
            Some(json!({ "body": big })),
        )
        .await;
    assert_eq!(s, StatusCode::PAYLOAD_TOO_LARGE);

    // Uploads must really be what they claim; a real PNG header passes.
    assert_eq!(
        t.upload(
            "/events/1011/files",
            "fake.png",
            "image/png",
            b"<html><script>alert(1)</script>"
        )
        .await,
        StatusCode::UNPROCESSABLE_ENTITY
    );
    assert_eq!(
        t.upload(
            "/events/1011/files",
            "dot.png",
            "image/png",
            b"\x89PNG\r\n\x1a\nrest-of-file"
        )
        .await,
        StatusCode::CREATED
    );
    // Files larger than the JSON limit still upload (their own limit applies).
    let mut pdf = b"%PDF-1.4\n".to_vec();
    pdf.resize(1024 * 1024 + 4096, b' ');
    assert_eq!(
        t.upload("/events/1011/files", "big.pdf", "application/pdf", &pdf)
            .await,
        StatusCode::CREATED
    );

    // Saved filter favourites: per user and page, unique names, owner-only delete.
    let (s, f) = t
        .call(
            Method::POST,
            "/sidebar_filters",
            Some(json!({ "page": "calendar", "name": "No prospects", "filters": { "Status": ["prospect"] } })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED);
    assert_eq!(f["filters"]["Status"][0], "prospect");
    let (s, e) = t
        .call(
            Method::POST,
            "/sidebar_filters",
            Some(json!({ "page": "calendar", "name": "No prospects" })),
        )
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(e["error"]["fields"]["name"], "has already been taken");
    let (s, _) = t
        .call(
            Method::POST,
            "/sidebar_filters",
            Some(json!({ "page": "nowhere", "name": "x" })),
        )
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(
        t.get("/sidebar_filters?page=calendar")
            .await
            .as_array()
            .unwrap()
            .len(),
        1
    );
    let ali = t.other("ali.raza@eventdesk.example").await;
    assert_eq!(
        ali.get("/sidebar_filters?page=calendar")
            .await
            .as_array()
            .unwrap()
            .len(),
        0
    );
    let (s, _) = ali
        .call(
            Method::DELETE,
            &format!("/sidebar_filters/{}", f["id"]),
            None,
        )
        .await;
    assert_eq!(s, StatusCode::NOT_FOUND);
    let (s, _) = t
        .call(
            Method::DELETE,
            &format!("/sidebar_filters/{}", f["id"]),
            None,
        )
        .await;
    assert_eq!(s, StatusCode::NO_CONTENT);

    // Menu selections: item must exist, quantity validated, closed events locked for Sales Team.
    let item = t.get("/settings/records/menu_item").await[0].clone();
    let (s, m) = t
        .call(
            Method::POST,
            "/events/1011/menu_selections",
            Some(json!({ "item_id": item["id"], "quantity": 40, "unit_price": 325 })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED);
    assert_eq!(m["name"], item["name"]);
    let (s, e) = t
        .call(
            Method::POST,
            "/events/1011/menu_selections",
            Some(json!({ "item_id": 999_999, "quantity": -1 })),
        )
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(e["error"]["fields"]["quantity"].is_string());
    let (s, m2) = t
        .call(
            Method::PUT,
            &format!("/menu_selections/{}", m["id"]),
            Some(json!({ "quantity": 50, "unit_price": 300 })),
        )
        .await;
    assert_eq!((s, m2["quantity"].as_i64()), (StatusCode::OK, Some(50)));
    let (s, _) = t
        .call(
            Method::POST,
            "/events/1009/menu_selections",
            Some(json!({ "item_id": item["id"] })),
        )
        .await;
    assert_eq!(s, StatusCode::FORBIDDEN);
    assert!(
        t.get("/events/1011/activities")
            .await
            .as_array()
            .unwrap()
            .iter()
            .any(|a| a["summary"].as_str().unwrap().contains("to the menu"))
    );
    let (s, _) = t
        .call(
            Method::DELETE,
            &format!("/menu_selections/{}", m["id"]),
            None,
        )
        .await;
    assert_eq!(s, StatusCode::NO_CONTENT);
    assert_eq!(
        t.get("/events/1011/menu_selections")
            .await
            .as_array()
            .unwrap()
            .len(),
        0
    );

    // Tripleseat-style lines: picklist and freehand lines (no catalog item), headings, sections, blank quantity.
    let (s, e) = t
        .call(
            Method::POST,
            "/events/1011/menu_selections",
            Some(json!({ "name": "  ", "section": "equipment" })),
        )
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(e["error"]["fields"]["name"].is_string(), "{e}");
    let (s, head) = t
        .call(
            Method::POST,
            "/events/1011/menu_selections",
            Some(json!({ "name": "Main Course - Buffet Style - 1 Station", "category": "Heading", "format": "buc",
                         "quantity": null, "price_blank": true, "total_price": 2500, "billing_ids": [116, 112] })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED, "{head}");
    // Like Tripleseat: the "Heading" category makes a heading; a line without a price keeps its typed Total.
    assert_eq!(
        (
            head["heading"].as_bool(),
            &head["quantity"],
            head["price_blank"].as_bool(),
            head["total_price"].as_i64(),
            head["format"].as_str(),
            head["section"].as_str()
        ),
        (Some(true), &Value::Null, Some(true), Some(2500), Some("buc"), Some("food"))
    );
    assert_eq!(head["billing_ids"], json!([116, 112]));
    for bad in [
        json!({ "name": "x", "format": "bold" }),
        json!({ "name": "x", "discount_value": "ten" }),
        json!({ "name": "x", "discount_value": "120%" }),
        json!({ "name": "x", "price_blank": true, "total_price": 200_000_000_000_i64 }),
        json!({ "name": "x", "quantity": 0.5, "unit_price": -200_000_000_000_i64 }),
        json!({ "name": "x", "quantity": -2 }),
    ] {
        let (s, e) = t
            .call(Method::POST, "/events/1011/menu_selections", Some(bad))
            .await;
        assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY, "{e}");
    }
    let (s, kabab) = t
        .call(
            Method::POST,
            "/events/1011/menu_selections",
            Some(json!({ "name": "Beef Seekh kabab", "quantity": null, "unit_price": 700,
                         "picklist": "Main Course - Buffet Style - (X - Station)", "style": "Main Course - Buffet Style - (X - Station)" })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED, "{kabab}");
    assert_eq!(
        (&kabab["quantity"], kabab["item_id"].as_i64()),
        (&Value::Null, Some(0))
    );
    let (s, chafer) = t
        .call(
            Method::POST,
            "/events/1011/menu_selections",
            Some(json!({ "name": "Round chafer", "section": "equipment", "quantity": 2, "unit_price": 6500,
                         "long_description": "(X) 6 Qt Round Chafer" })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED, "{chafer}");
    assert_eq!(chafer["section"], "equipment");
    // A change may rename the line; fields left out keep their value.
    let (s, c2) = t
        .call(
            Method::PUT,
            &format!("/menu_selections/{}", chafer["id"]),
            Some(json!({ "name": "Round chafer roll top", "quantity": 3, "unit_price": 6500 })),
        )
        .await;
    assert_eq!(s, StatusCode::OK, "{c2}");
    assert_eq!(
        (
            c2["name"].as_str(),
            c2["section"].as_str(),
            c2["long_description"].as_str(),
            c2["quantity"].as_i64()
        ),
        (
            Some("Round chafer roll top"),
            Some("equipment"),
            Some("(X) 6 Qt Round Chafer"),
            Some(3)
        )
    );
    let (s, _) = t
        .call(
            Method::PUT,
            &format!("/menu_selections/{}", chafer["id"]),
            Some(json!({ "name": "", "quantity": 3 })),
        )
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    // Discount, Category and taxes are kept when a later change leaves them out (older screens).
    let (s, c3) = t
        .call(
            Method::PUT,
            &format!("/menu_selections/{}", chafer["id"]),
            Some(json!({ "quantity": 3, "unit_price": 6500, "discount_value": "10%", "discount_type": "per_item",
                         "category": "Equiptment", "billing_ids": [116] })),
        )
        .await;
    assert_eq!(s, StatusCode::OK, "{c3}");
    let (s, c4) = t
        .call(
            Method::PUT,
            &format!("/menu_selections/{}", chafer["id"]),
            Some(json!({ "quantity": 4, "unit_price": 6500 })),
        )
        .await;
    assert_eq!(s, StatusCode::OK, "{c4}");
    assert_eq!(
        (
            c4["discount_value"].as_str(),
            c4["discount_type"].as_str(),
            c4["category"].as_str(),
            c4["heading"].as_bool(),
            c4["section"].as_str()
        ),
        (
            Some("10%"),
            Some("per_item"),
            Some("Equiptment"),
            Some(false),
            Some("equipment")
        )
    );
    assert_eq!(c4["billing_ids"], json!([116]));
    // Lines keep the order they were added in until staff move them.
    let order = |t: Value| -> Vec<i64> {
        t.as_array()
            .unwrap()
            .iter()
            .map(|m| m["id"].as_i64().unwrap())
            .collect()
    };
    let (h, k, c) = (
        head["id"].as_i64().unwrap(),
        kabab["id"].as_i64().unwrap(),
        chafer["id"].as_i64().unwrap(),
    );
    assert_eq!(
        order(t.get("/events/1011/menu_selections").await),
        vec![h, k, c]
    );
    // A line that moves counts as changed (the Tripleseat sync then writes the new order); the rest keep theirs.
    let stamps = |t: Value| -> Vec<(i64, String)> {
        t.as_array()
            .unwrap()
            .iter()
            .map(|m| (m["id"].as_i64().unwrap(), m["updated_at"].as_str().unwrap().to_string()))
            .collect()
    };
    let before = stamps(t.get("/events/1011/menu_selections").await);
    tokio::time::sleep(std::time::Duration::from_millis(5)).await;
    let (s, _) = t
        .call(
            Method::POST,
            "/events/1011/menu_selections/order",
            Some(json!({ "ids": [k, h] })),
        )
        .await;
    assert_eq!(s, StatusCode::NO_CONTENT);
    assert_eq!(
        order(t.get("/events/1011/menu_selections").await),
        vec![k, h, c]
    );
    let after = stamps(t.get("/events/1011/menu_selections").await);
    let stamp = |v: &[(i64, String)], id: i64| v.iter().find(|x| x.0 == id).unwrap().1.clone();
    assert_ne!(stamp(&before, k), stamp(&after, k));
    assert_ne!(stamp(&before, h), stamp(&after, h));
    assert_eq!(stamp(&before, c), stamp(&after, c));
    tokio::time::sleep(std::time::Duration::from_millis(5)).await;
    let (s, _) = t
        .call(
            Method::POST,
            "/events/1011/menu_selections/order",
            Some(json!({ "ids": [k, h] })),
        )
        .await;
    assert_eq!(s, StatusCode::NO_CONTENT);
    assert_eq!(stamps(t.get("/events/1011/menu_selections").await), after);
    let (s, _) = t
        .call(
            Method::POST,
            "/events/1011/menu_selections/order",
            Some(json!({ "ids": [999_999] })),
        )
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    // The menu's Save button: asks the sync to send the menu now; stored per event, changes no line.
    let lines_before = t.get("/events/1011/menu_selections").await;
    let (s, _) = t.call(Method::POST, "/events/1011/menu_selections/save", None).await;
    assert_eq!(s, StatusCode::NO_CONTENT);
    let (s, _) = t.call(Method::POST, "/events/1011/menu_selections/save", None).await;
    assert_eq!(s, StatusCode::NO_CONTENT);
    let saves = t.st.db.collection::<bson::Document>("menu_saves");
    assert_eq!(saves.count_documents(bson::doc! { "event_id": 1011 }).await.unwrap(), 1);
    let saved = saves.find_one(bson::doc! { "event_id": 1011 }).await.unwrap().unwrap();
    assert!(saved.get_str("saved_at").unwrap().ends_with('Z'));
    assert_eq!(t.get("/events/1011/menu_selections").await, lines_before);
    let (s, _) = t.call(Method::POST, "/events/999999/menu_selections/save", None).await;
    assert_eq!(s, StatusCode::NOT_FOUND);
    // A picklist title or sub-heading that Tripleseat files under "Food" (e.g. "Rice/Noodles") is a heading too,
    // and stays one while its category is kept; choosing another category decides it again.
    let (s, title) = t
        .call(
            Method::POST,
            "/events/1011/menu_selections",
            Some(json!({ "name": "Rice/Noodles", "category": "Food", "heading": true, "format": "buc",
                         "quantity": null, "price_blank": true, "picklist": "Main Course - Family Style - (X - Tables)" })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED, "{title}");
    assert_eq!(
        (title["heading"].as_bool(), title["category"].as_str()),
        (Some(true), Some("Food"))
    );
    let put_title = |body: Value| {
        let path = format!("/menu_selections/{}", title["id"]);
        let t = &t;
        async move { t.call(Method::PUT, &path, Some(body)).await }
    };
    let (s, t2) = put_title(json!({ "name": "Rice / Noodles", "heading": true, "category": "Food",
                                     "quantity": null, "price_blank": true }))
    .await;
    assert_eq!(s, StatusCode::OK, "{t2}");
    assert_eq!(
        (t2["heading"].as_bool(), t2["name"].as_str()),
        (Some(true), Some("Rice / Noodles"))
    );
    let (_, t3) = put_title(json!({ "heading": true, "category": "Beverage", "quantity": null, "price_blank": true })).await;
    assert_eq!(t3["heading"].as_bool(), Some(false), "{t3}");
    let (_, t4) = put_title(json!({ "heading": false, "category": "Heading", "quantity": null, "price_blank": true })).await;
    assert_eq!(t4["heading"].as_bool(), Some(true), "{t4}");
    let (_, t5) = put_title(json!({ "heading": false, "category": "Heading", "quantity": null, "price_blank": true })).await;
    assert_eq!(t5["heading"].as_bool(), Some(true), "the Heading category is always a heading: {t5}");
    let (_, t6) = put_title(json!({ "heading": true, "category": "Food", "quantity": null, "price_blank": true })).await;
    assert_eq!(t6["heading"].as_bool(), Some(false), "{t6}");
    let (_, t7) = put_title(json!({ "heading": true, "category": "Food", "quantity": null, "price_blank": true })).await;
    assert_eq!(t7["heading"].as_bool(), Some(true), "{t7}");
    // The calculators only see Food items: not the headings, not the equipment line.
    let food = t.get("/events/1011/catering").await;
    let names: Vec<&str> = food["lines"]
        .as_array()
        .unwrap()
        .iter()
        .map(|l| l["item"].as_str().unwrap())
        .collect();
    assert_eq!(names, vec!["Beef Seekh kabab"], "{food}");
    for m in [&head, &kabab, &chafer, &title] {
        let (s, _) = t
            .call(
                Method::DELETE,
                &format!("/menu_selections/{}", m["id"]),
                None,
            )
            .await;
        assert_eq!(s, StatusCode::NO_CONTENT);
    }

    // API reference is public and lists the newest routes.
    for p in ["/api/v1/docs", "/api/v1/openapi.json"] {
        let res = t
            .app
            .clone()
            .oneshot(Request::get(p).body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK, "{p}");
        let body = res.into_body().collect().await.unwrap().to_bytes();
        assert!(
            String::from_utf8_lossy(&body).contains("/api/v1/menu_selections/{id}"),
            "{p}"
        );
    }

    // Lookups carry the custom fields the event form names its inputs after.
    let lk = t.get("/lookups").await;
    assert!(
        lk["custom_fields"]
            .as_array()
            .unwrap()
            .iter()
            .any(|f| f["name"] == "Exit Time")
    );
    t.done().await;
}

#[tokio::test]
async fn serviceware_counts_from_rules() {
    let t = T::new(ALI).await;
    let items = t.get("/settings/records/menu_item").await;
    let id_of = |name: &str| {
        items
            .as_array()
            .unwrap()
            .iter()
            .find(|i| i["name"] == name)
            .map(|i| i["id"].clone())
            .unwrap()
    };
    let style = "Appetizer - Butler Style - (X - Servers)";

    // The seed has the butler templates and the three default rules (tong and ramekin per plate, teaspoon per
    // ramekin). Templates and rules are checked so the calculator can read them; only admins may change them.
    assert!(
        t.get("/settings/records/ware_template")
            .await
            .as_array()
            .unwrap()
            .len()
            >= 4
    );
    assert_eq!(
        t.get("/settings/records/ware_rule")
            .await
            .as_array()
            .unwrap()
            .len(),
        3
    );
    let (s, e) = t
        .call(
            Method::POST,
            "/settings/records/ware_rule",
            Some(json!({ "name": "bad", "data": { "piece": "", "every": 0 } })),
        )
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(e["error"]["fields"]["piece"].is_string() && e["error"]["fields"]["every"].is_string());
    let (s, _) = t
        .call(
            Method::POST,
            "/settings/records/ware_template",
            Some(json!({ "name": "no lines", "data": { "style": style, "ware": "Serviceware" } })),
        )
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    let sam = t.other(SAM).await;
    let (s, _) = sam
        .call(
            Method::POST,
            "/settings/records/ware_rule",
            Some(json!({ "name": "x", "data": { "piece": "Tong", "per": "main" } })),
        )
        .await;
    assert_eq!(s, StatusCode::FORBIDDEN);
    let (s, v) = t
        .call(
            Method::POST,
            "/settings/records/ware_template",
            Some(json!({ "name": "Garden Salad - Disposable", "data": {
                "style": style, "ware": "Disposable Guestware", "item": "Garden Salad",
                "lines": "(X) 3X3 Disposable Clear Wavy Edge Plate" } })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED, "{v}");

    // No rule yet for the napkins, tray and label holder: those lines must stay "(X)".
    for (name, data) in [
        (
            "Butler servers: 1 per 25 guests",
            json!({ "kind": "unit", "style": "Butler", "every": 25, "min": 1 }),
        ),
        (
            "Slate plate: 1 per server",
            json!({ "piece": "Slate Plate", "per": "unit" }),
        ),
        (
            "Gloves: 2 per server",
            json!({ "piece": "Gloves", "per": "unit", "times": 2 }),
        ),
        (
            "Disposable plate: 1 per guest",
            json!({ "piece": "Disposable", "per": "guest" }),
        ),
    ] {
        let (s, v) = t
            .call(
                Method::POST,
                "/settings/records/ware_rule",
                Some(json!({ "name": name, "data": data })),
            )
            .await;
        assert_eq!(s, StatusCode::CREATED, "{v}");
    }

    // Event 1009 has 200 guests (closed, so this needs the admin).
    let (s, m) = t
        .call(
            Method::POST,
            "/events/1009/menu_selections",
            Some(json!({ "item_id": id_of("Chicken Pakora"), "quantity": 200, "unit_price": 300, "style": style })),
        )
        .await;
    assert_eq!((s, m["style"].as_str()), (StatusCode::CREATED, Some(style)));
    let (s, e) = t
        .call(
            Method::POST,
            "/events/1009/menu_selections",
            Some(json!({ "quantity": null, "item_id": id_of("Garden Salad"), "style": style, "guest_count": 0 })),
        )
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(e["error"]["fields"]["guest_count"].is_string());
    let (s, salad) = t
        .call(
            Method::POST,
            "/events/1009/menu_selections",
            Some(json!({ "quantity": null, "item_id": id_of("Garden Salad"), "style": style, "guest_count": 50 })),
        )
        .await;
    assert_eq!(
        (s, salad["guest_count"].as_i64()),
        (StatusCode::CREATED, Some(50))
    );
    let (s, aloo) = t
        .call(
            Method::POST,
            "/events/1009/menu_selections",
            Some(json!({ "quantity": null, "item_id": id_of("Aloo Pakora"), "style": style })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED);

    let r = t.get("/events/1009/serviceware").await;
    assert_eq!(r["guests"], 200);
    let blocks = r["blocks"].as_array().unwrap();
    assert_eq!(blocks.len(), 3, "{r}");
    // Heading row: 200 / 25 = 8 servers, 2 gloves each; the rest wait for a rule.
    assert_eq!(blocks[0]["selection_id"], Value::Null);
    assert!(blocks.iter().all(|b| b["group"] == "appetizer / butler"));
    assert_eq!(blocks[0]["unit"]["count"], 8);
    assert_eq!(
        blocks[0]["text"],
        "(16) White Cotton Gloves\n(X) 5\" Black Cocktail Napkins\n(X) 10\" Round Chrome Tray\n(X) Mini Label Holder"
    );
    assert_eq!(blocks[0]["complete"], false);
    assert_eq!(
        blocks[0]["lines"][1]["note"],
        "No count rule for this piece yet"
    );
    // The item: 8 plates, and (from the seeded rules) a tong and a ramekin per plate, a teaspoon per ramekin.
    assert_eq!(blocks[1]["selection_id"], m["id"]);
    assert_eq!(
        blocks[1]["text"],
        "(8) 21\" Black Slate Plate\n(8) 4\" Chrome Pastry Tong\n(8) 5oz White Porcelain Ramekin\n(8) 4\" Stainless Steel Teaspoon"
    );
    assert_eq!(blocks[1]["complete"], true);
    // Serviceware comes before disposables; the salad is for its own 50 guests.
    assert_eq!(blocks[2]["selection_id"], salad["id"]);
    assert_eq!(
        (blocks[2]["ware"].as_str(), blocks[2]["guests"].as_i64()),
        (Some("Disposable Guestware"), Some(50))
    );
    assert_eq!(
        blocks[2]["text"],
        "(50) 3X3 Disposable Clear Wavy Edge Plate"
    );
    // A styled item with no template is listed, not silently dropped.
    assert_eq!(r["missing"].as_array().unwrap().len(), 1);
    assert_eq!(r["missing"][0]["selection_id"], aloo["id"]);

    // Trying the rules without an event: 300 guests is 12 servers. Everyone may try; the input is checked.
    let p = sam
        .get("/serviceware/preview?guests=300&style=Appetizer%20-%20Butler%20Style%20-%20(X%20-%20Servers)&item=chicken%20pakora")
        .await;
    assert_eq!(p["blocks"].as_array().unwrap().len(), 2, "{p}");
    assert_eq!(p["blocks"][0]["lines"][0]["count"], 24);
    assert_eq!(
        p["blocks"][1]["text"],
        "(12) 21\" Black Slate Plate\n(12) 4\" Chrome Pastry Tong\n(12) 5oz White Porcelain Ramekin\n(12) 4\" Stainless Steel Teaspoon"
    );
    let (s, e) = sam
        .call(Method::GET, "/serviceware/preview?guests=-5", None)
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(
        e["error"]["fields"]["guests"].is_string() && e["error"]["fields"]["style"].is_string()
    );
    t.done().await;
}

#[tokio::test]
async fn catering_amounts_from_the_excel() {
    let t = T::new(ALI).await;
    let items = t.get("/settings/records/menu_item").await;
    let id_of = |name: &str| {
        items
            .as_array()
            .unwrap()
            .iter()
            .find(|i| i["name"] == name)
            .map(|i| i["id"].clone())
            .unwrap_or_else(|| panic!("no menu item {name}"))
    };
    let style = "Appetizer - Butler Style - (X - Servers)";

    // The food table is seeded from the Excel; records are checked so the calculator can read them, and only
    // admins may change them.
    assert!(
        t.get("/settings/records/food_item")
            .await
            .as_array()
            .unwrap()
            .len()
            > 700
    );
    let (s, e) = t
        .call(
            Method::POST,
            "/settings/records/food_item",
            Some(json!({ "name": "bad", "data": { "item": "", "portion": -1, "capacity": 0 } })),
        )
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    for f in ["item", "portion", "capacity"] {
        assert!(e["error"]["fields"][f].is_string(), "{e}");
    }
    let (s, e) = t
        .call(
            Method::POST,
            "/settings/records/food_rule",
            Some(json!({ "name": "bad", "data": { "small_max": 0.8, "medium_max": 0.5, "round_pieces": 0 } })),
        )
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(
        e["error"]["fields"]["medium_max"].is_string()
            && e["error"]["fields"]["round_pieces"].is_string()
    );
    let sam = t.other(SAM).await;
    let (s, _) = sam
        .call(
            Method::POST,
            "/settings/records/food_item",
            Some(json!({ "name": "x", "data": { "item": "x", "portion": 1 } })),
        )
        .await;
    assert_eq!(s, StatusCode::FORBIDDEN);

    // Event 1009 has 200 guests (closed, so this needs the admin).
    let (s, veg) = t
        .call(
            Method::POST,
            "/events/1009/menu_selections",
            Some(json!({ "quantity": null, "item_id": id_of("Vegetable Pakora"), "style": style })),
        )
        .await;
    assert_eq!(
        (s, veg["mos"].as_bool(), veg["packaging"].as_str()),
        (StatusCode::CREATED, Some(false), Some("tray"))
    );
    let (s, chicken) = t
        .call(
            Method::POST,
            "/events/1009/menu_selections",
            Some(json!({ "quantity": null, "item_id": id_of("Chicken Pakora"), "style": style, "packaging": "insert" })),
        )
        .await;
    assert_eq!(
        (s, chicken["packaging"].as_str()),
        (StatusCode::CREATED, Some("insert"))
    );
    let (s, _) = t
        .call(
            Method::POST,
            "/events/1009/menu_selections",
            Some(
                json!({ "quantity": null, "item_id": id_of("Chicken Pakora"), "style": style, "packaging": "boxes" }),
            ),
        )
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    let (s, odd) = t
        .call(
            Method::POST,
            "/events/1009/menu_selections",
            Some(json!({ "quantity": null, "item_id": id_of("Copy of Haleem"), "style": style })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED);

    let r = t.get("/events/1009/catering").await;
    assert_eq!(r["guests"], 200);
    let lines = r["lines"].as_array().unwrap();
    assert_eq!(lines.len(), 3, "{r}");
    // Vegetable Pakora, butler (Excel row 233): 200 × 3.2 oz = 40 lb ÷ 7.5 = 5.33 Full Trays → 5 Full & 1 Small.
    assert_eq!(lines[0]["pick_id"], veg["id"]);
    assert_eq!(lines[0]["matched"], "Appetizer, Butler (Excel row 233)");
    assert_eq!(lines[0]["lines"][0], "5 Full & 1 Small Tray");
    // Chicken Pakora, butler (row 171): 3.3 pc × 200 = 660 pcs ÷ 100 = 6.6 FT; × 4/3 = 8.8 → 9 insert pans;
    // meat 7 lb × 6.6 = 46.2 → 47 lb.
    assert_eq!(
        lines[1]["lines"][0],
        "6.6 FT --> 9 Insert Pan (47 Lb) 660 Pcs"
    );
    // Not in the Excel or past events: listed, not calculated.
    assert_eq!(
        (lines[2]["pick_id"].clone(), lines[2]["found"].as_bool()),
        (odd["id"].clone(), Some(false))
    );
    assert!(lines[2]["lines"].as_array().unwrap().is_empty());

    // A filled-in Qty is the guests the line is for (Excel amounts for 50, not the event's 200):
    // 50 × 3.2 oz = 10 lb ÷ 7.5 = 1.33 Full Trays → 1 Full & 1 Small; blank again: the event's 200.
    let (s, _) = t
        .call(Method::PUT, &format!("/menu_selections/{}", veg["id"]), Some(json!({ "style": style, "quantity": 50 })))
        .await;
    assert_eq!(s, StatusCode::OK);
    let r = t.get("/events/1009/catering").await;
    assert_eq!((r["lines"][0]["guests"].as_i64(), r["lines"][0]["lines"][0].as_str()), (Some(50), Some("1 Full & 1 Small Tray")), "{r}");
    let (s, _) = t
        .call(Method::PUT, &format!("/menu_selections/{}", veg["id"]), Some(json!({ "style": style, "quantity": null })))
        .await;
    assert_eq!(s, StatusCode::OK);
    let r = t.get("/events/1009/catering").await;
    assert_eq!(r["lines"][0]["lines"][0], "5 Full & 1 Small Tray", "{r}");

    // Made on site: the raw ingredients (besan) replace the cooked trays.
    let (s, m) = t
        .call(
            Method::PUT,
            &format!("/menu_selections/{}", veg["id"]),
            Some(json!({ "style": style, "mos": true })),
        )
        .await;
    assert_eq!((s, m["mos"].as_bool()), (StatusCode::OK, Some(true)));
    let r = t.get("/events/1009/catering").await;
    let first = r["lines"][0]["lines"].as_array().unwrap();
    assert!(
        first
            .iter()
            .all(|l| !l.as_str().unwrap().contains("Full & 1 Small Tray")),
        "{r}"
    );
    assert!(
        first.iter().any(|l| l.as_str().unwrap().ends_with("Besan")),
        "{r}"
    );

    // Trying without an event; everyone may try; the input is checked. 100 × 6 oz = 600 oz ÷ 128 → 5 gallons.
    let p = sam
        .get("/catering/preview?guests=100&item=Mango%20Lassi&style=Cold%20Beverage")
        .await;
    assert_eq!(p["lines"][0]["text"], "5 Gallon", "{p}");
    let (s, e) = sam
        .call(Method::GET, "/catering/preview?guests=-5", None)
        .await;
    assert_eq!(s, StatusCode::UNPROCESSABLE_ENTITY);
    assert!(e["error"]["fields"]["guests"].is_string() && e["error"]["fields"]["item"].is_string());
    t.done().await;
}

/// Once an event has a menu, its money is worked out from it as Tripleseat does (and locked on the edit form):
/// Actual = line totals, Grand = Actual + 9% Sales Tax on the lines ticked for it, Deposit = 50% of Grand unless
/// typed before, Amount Due = Grand - payments.
#[tokio::test]
async fn event_money_from_the_menu() {
    let t = T::new(ALI).await;
    let ev = t.get("/events/1011").await;
    assert_eq!(
        (ev["actual_amount"].as_i64(), ev["money_locked"].as_bool()),
        (Some(12000), Some(false)),
        "{ev}"
    );
    let mut ids = vec![];
    for b in [
        json!({ "name": "Chicken Biryani", "quantity": 10, "unit_price": 1500, "billing_ids": [116, 112, 115] }),
        json!({ "name": "Mango Lassi", "section": "beverage", "quantity": 2, "unit_price": 2500, "billing_ids": [115, 112] }),
        json!({ "name": "Main Course - Buffet Style - 1 Station", "category": "Heading", "quantity": null,
                "price_blank": true, "billing_ids": [116, 112] }),
        json!({ "name": "Delivery Fee", "section": "misc", "quantity": null, "price_blank": true, "total_price": 2000,
                "billing_ids": [116] }),
        json!({ "name": "Half tray", "quantity": 0.5, "unit_price": 1000, "billing_ids": [116] }),
    ] {
        let (s, m) = t
            .call(Method::POST, "/events/1011/menu_selections", Some(b))
            .await;
        assert_eq!(s, StatusCode::CREATED, "{m}");
        ids.push(m["id"].clone());
    }
    let money = |v: &Value| {
        (
            v["actual_amount"].as_i64(),
            v["grand_total"].as_i64(),
            v["deposit_amount"].as_i64(),
            v["amount_due"].as_i64(),
        )
    };
    // $150 + $50 + $20 + $5 = $225.00; 9% of $175.00 = $15.75; Grand $240.75; Deposit 50% = $120.38 (half up)
    let ev = t.get("/events/1011").await;
    assert_eq!(money(&ev), (Some(22500), Some(24075), Some(12038), Some(24075)), "{ev}");
    assert_eq!(ev["money_locked"].as_bool(), Some(true));
    let (s, _) = t
        .call(
            Method::POST,
            "/events/1011/payments",
            Some(json!({ "amount": 5000, "payment_method": "Cash" })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED);
    let ev = t.get("/events/1011").await;
    assert_eq!(money(&ev), (Some(22500), Some(24075), Some(12038), Some(19075)), "{ev}");
    // removing a line works it out again: $75.00; 9% of $25.00 = $2.25; Grand $77.25; Deposit $38.63; Due $27.25
    let (s, _) = t
        .call(Method::DELETE, &format!("/menu_selections/{}", ids[0]), None)
        .await;
    assert_eq!(s, StatusCode::NO_CONTENT);
    let ev = t.get("/events/1011").await;
    assert_eq!(money(&ev), (Some(7500), Some(7725), Some(3863), Some(2725)), "{ev}");
    // a deposit typed before the menu existed stays, as on Tripleseat
    let mut ed = t.get("/events/1009").await;
    ed["deposit_amount"] = json!(12000);
    ed["custom_field_values"] = json!(t.offsite_info().await);
    let (s, v) = t.call(Method::PUT, "/events/1009", Some(ed)).await;
    assert_eq!(s, StatusCode::OK, "{v}");
    let (s, m) = t
        .call(
            Method::POST,
            "/events/1009/menu_selections",
            Some(json!({ "name": "Samosa", "quantity": 100, "unit_price": 300, "billing_ids": [116] })),
        )
        .await;
    assert_eq!(s, StatusCode::CREATED, "{m}");
    let ev = t.get("/events/1009").await;
    assert_eq!(
        (ev["actual_amount"].as_i64(), ev["grand_total"].as_i64(), ev["deposit_amount"].as_i64()),
        (Some(30000), Some(32700), Some(12000)),
        "{ev}"
    );
    // typed amounts on the edit form don't count once the menu decides them (locked there, as in Tripleseat)
    let mut ed = ev.clone();
    for k in ["actual_amount", "grand_total", "deposit_amount", "amount_due"] {
        ed[k] = json!(1);
    }
    let (s, v) = t.call(Method::PUT, "/events/1009", Some(ed)).await;
    assert_eq!(s, StatusCode::OK, "{v}");
    assert_eq!(
        (v["actual_amount"].as_i64(), v["grand_total"].as_i64(), v["deposit_amount"].as_i64(), v["amount_due"].as_i64()),
        (Some(30000), Some(32700), Some(12000), ev["amount_due"].as_i64()),
        "{v}"
    );
    t.done().await;
}
