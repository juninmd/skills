# Distributed Architecture Flow and Stack

Guidelines for designing resilient and scalable distributed systems.

## 1. System Decomposition
- Analyze requirements to identify bounded contexts.
- Establish clear service boundaries and API contracts (REST/gRPC).

## 2. Messaging Strategy
- **Patterns:** Request-Response, Publish-Subscribe, Event Streaming.
- **Brokers:** Kafka (throughput/streaming), RabbitMQ (routing).
- **Versioning:** Define message schemas and evolution rules.

## 3. Reliability and Resilience
- **Patterns:** Circuit breakers, retries with exponential backoff, timeouts.
- **Idempotency:** Crucial for handling duplicate messages in distributed flows.
- **DLQ:** Dead Letter Queues for managing failed message processing.

## 4. Observability and Monitoring
- **Tracing:** Jaeger/Zipkin/OpenTelemetry.
- **Metrics:** Queue depth, latency, error rates.
- **Logging:** Centralized log management.

## 5. Deployment and Scalability
- **Scaling:** Service and messaging cluster scaling policies.
- **Service Discovery:** Platform DNS / Kubernetes Services; adopt a service mesh only when mTLS or traffic shaping justifies the operational cost.

## Recommended Stack
- **Messaging:** Kafka + Schema Registry for high-throughput replayable streams; RabbitMQ for complex routing.
- **Contracts:** gRPC or Protobuf for internal RPC; OpenAPI/REST at the public edge.
- **Consistency:** Transactional Outbox + CDC (Debezium) or polled outbox relay.
- **Resilience & Observability:** OpenTelemetry for traces/metrics/logs; implement circuit breakers, retries, and idempotency in the service runtime (`backend-systems` / `rust-engineering`, `go-engineering`, `dotnet-engineering`).

## References
- [Microservices Patterns](https://microservices.io/patterns/)
- [gRPC Documentation](https://grpc.io/docs/)
- [Debezium Reference](https://debezium.io/documentation/reference/stable/)
