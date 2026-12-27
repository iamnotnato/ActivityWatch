use std::time::Instant;

use rocket::http::Status;
use rocket::serde::json::{json, Json, Value};
use rocket::State;

use aw_models::Query;

use crate::endpoints::{HttpErrorJson, ServerState};

#[post("/", data = "<query_req>", format = "application/json")]
pub fn query(query_req: Json<Query>, state: &State<ServerState>) -> Result<Value, HttpErrorJson> {
    let start = Instant::now();
    let query_code = query_req.0.query.join("\n");
    let intervals = &query_req.0.timeperiods;
    let mut results = Vec::new();
    let datastore = &state.datastore;
    for interval in intervals {
        let result = match aw_query::query(&query_code, interval, datastore) {
            Ok(data) => data,
            Err(e) => {
                warn!("Query failed: {:?}", e);
                return Err(HttpErrorJson::new(
                    Status::InternalServerError,
                    e.to_string(),
                ));
            }
        };
        results.push(result);
    }
    let elapsed = start.elapsed();
    if elapsed.as_secs_f64() >= 3.0 {
        warn!(
            "Slow query took {:.2}s across {} period(s)",
            elapsed.as_secs_f64(),
            intervals.len()
        );
    }
    Ok(json!(results))
}
