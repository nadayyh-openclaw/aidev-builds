use std::time::Instant;

use axum::{
    extract::Request,
    middleware::{self, Next},
    response::Response,
    routing::{get, post},
    Json, Router,
};
use chrono::{SecondsFormat, Utc};
use serde_json::{json, Value};

pub fn app() -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/echo", post(echo))
        .route("/time", get(time))
        .layer(middleware::from_fn(request_logger))
}

async fn request_logger(request: Request, next: Next) -> Response {
    let method = request.method().clone();
    let uri = request.uri().clone();
    let started = Instant::now();

    let response = next.run(request).await;

    tracing::info!(
        method = %method,
        uri = %uri,
        status = response.status().as_u16(),
        elapsed_ms = started.elapsed().as_millis() as u64,
        "request completed"
    );

    response
}

async fn health() -> Json<Value> {
    Json(json!({ "status": "ok" }))
}

async fn echo(Json(payload): Json<Value>) -> Json<Value> {
    Json(payload)
}

async fn time() -> Json<Value> {
    let now = Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true);
    Json(json!({ "time": now }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{
        body::Body,
        http::{Request, StatusCode},
    };
    use http_body_util::BodyExt;
    use tower::ServiceExt;

    async fn json_body(response: Response) -> Value {
        let bytes = response
            .into_body()
            .collect()
            .await
            .expect("body should be readable")
            .to_bytes();
        serde_json::from_slice(&bytes).expect("body should be valid JSON")
    }

    #[tokio::test]
    async fn health_returns_ok() {
        let response = app()
            .oneshot(
                Request::builder()
                    .uri("/health")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();

        assert_eq!(response.status(), StatusCode::OK);
        assert_eq!(json_body(response).await, json!({ "status": "ok" }));
    }

    #[tokio::test]
    async fn echo_returns_received_json() {
        let payload = json!({
            "message": "hello",
            "count": 3,
            "nested": { "items": [1, 2, 3], "active": true }
        });

        let response = app()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/echo")
                    .header("content-type", "application/json")
                    .body(Body::from(payload.to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();

        assert_eq!(response.status(), StatusCode::OK);
        assert_eq!(json_body(response).await, payload);
    }

    #[tokio::test]
    async fn time_returns_current_utc_iso8601() {
        let response = app()
            .oneshot(
                Request::builder()
                    .uri("/time")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();

        assert_eq!(response.status(), StatusCode::OK);

        let body = json_body(response).await;
        let time = body
            .get("time")
            .and_then(Value::as_str)
            .expect("response should contain a time string");
        assert!(time.ends_with('Z'), "time should be UTC: {time}");

        let parsed = chrono::DateTime::parse_from_rfc3339(time)
            .expect("time should be valid ISO8601 / RFC3339")
            .with_timezone(&Utc);
        let skew = (Utc::now() - parsed).num_seconds().abs();
        assert!(skew < 60, "time should be close to now, skew was {skew}s");
    }
}
