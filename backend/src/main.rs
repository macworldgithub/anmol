//! `eventdesk serve` (default) runs the API; `eventdesk seed [--reset]` loads the demo data;
//! `eventdesk healthcheck` exits 0 when the local server answers /api/v1/health (used by Docker).

use std::sync::Arc;

use eventdesk_api::{config::Config, db, routes, seed, state::AppState};
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let _ = dotenvy::dotenv();
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| "info,tower_http=info".into()),
        )
        .init();
    let cfg = Config::from_env();
    if std::env::args().nth(1).as_deref() == Some("healthcheck") {
        std::process::exit(if healthcheck(cfg.port).await { 0 } else { 1 });
    }
    let database = db::connect(&cfg.mongodb_uri, &cfg.db_name).await?;
    db::ensure_indexes(&database).await?;
    let st = AppState {
        db: database,
        cfg: Arc::new(cfg.clone()),
    };
    // events with a menu get their money worked out from it once (later on every menu change)
    match routes::menus::backfill_money(&st).await {
        Ok(0) => {}
        Ok(n) => tracing::info!("worked out the money of {n} event(s) from their menus"),
        Err(e) => tracing::warn!("money from menus not worked out: {e}"),
    }

    let args: Vec<String> = std::env::args().skip(1).collect();
    match args.first().map(String::as_str) {
        Some("seed") => {
            let reset = args.iter().any(|a| a == "--reset");
            let dir = std::env::var("SEED_DIR").unwrap_or_else(|_| "seed".into());
            seed::run(&st, std::path::Path::new(&dir), reset).await?;
            return Ok(());
        }
        None | Some("serve") => {}
        Some(other) => anyhow::bail!("unknown command {other}; use `serve` or `seed [--reset]`"),
    }

    let addr = format!("{}:{}", cfg.host, cfg.port);
    let listener = tokio::net::TcpListener::bind(&addr).await?;
    tracing::info!("EventDesk API listening on http://{addr}");
    axum::serve(
        listener,
        routes::app(st).into_make_service_with_connect_info::<std::net::SocketAddr>(),
    )
    .with_graceful_shutdown(shutdown())
    .await?;
    Ok(())
}

/// Stops on Ctrl+C, and on SIGTERM where it exists (`docker stop`, systemd).
async fn shutdown() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let term = async {
        if let Ok(mut s) = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            s.recv().await;
        }
    };
    #[cfg(not(unix))]
    let term = std::future::pending::<()>();
    tokio::select! {
        _ = ctrl_c => {},
        _ = term => {},
    }
    tracing::info!("shutting down");
}

/// Plain HTTP/1.0 GET of /api/v1/health on this machine, so the image needs no curl.
async fn healthcheck(port: u16) -> bool {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    let run = async {
        let mut c = tokio::net::TcpStream::connect(("127.0.0.1", port))
            .await
            .ok()?;
        c.write_all(b"GET /api/v1/health HTTP/1.0\r\nHost: localhost\r\n\r\n")
            .await
            .ok()?;
        let mut buf = Vec::new();
        c.read_to_end(&mut buf).await.ok()?;
        let text = String::from_utf8_lossy(&buf);
        Some(text.starts_with("HTTP/1.0 200") || text.starts_with("HTTP/1.1 200"))
    };
    matches!(
        tokio::time::timeout(std::time::Duration::from_secs(4), run).await,
        Ok(Some(true))
    )
}
