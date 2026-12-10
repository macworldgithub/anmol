//! EventDesk API: Axum + MongoDB back end for the EventDesk front end (`../app`).

pub mod activity;
pub mod auth;
pub mod config;
pub mod db;
pub mod error;
pub mod models;
pub mod routes;
pub mod seed;
pub mod serviceware;
pub mod state;
