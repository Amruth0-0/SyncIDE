# SyncIDE Deployment & Database Architecture

## 1. Single-Replica Deployment Constraints (SQLite WAL Mode)

SyncIDE is currently optimized for single-replica deployment target (e.g., AWS ECS single task). Because the system uses **SQLite** as its persistence engine, the following deployment constraints must be strictly adhered to:
- **Maximum Replica Limit**: Restrict the ECS Task Count (or Kubernetes ReplicaCount) to exactly `1`. Multi-instance parallel writes will cause database lock conflicts (`database is locked` error) and database state desynchronization.
- **Sticky Sessions (Session Affinity)**: If any load balancing (ALB) is configured, sticky sessions must be enabled to ensure that WebSocket handshake and subsequent socket messages route to the same server replica consistently.

## 2. Multi-Instance Autoscaling Strategy (PostgreSQL/MySQL Migration)

To horizontally scale SyncIDE to multiple server replicas/instances in the future:
1. **Replace SQLite**: Replace the local file-based database service [dbService.js](file:///c:/Coding%20Stuff/SyncIDE/backend/services/dbService.js) with standard database client drivers (e.g., pg for PostgreSQL, mysql2 for MySQL).
2. **Yjs Persistence Adapter**: Use a centralized relational adapter or custom queries in `dbService.js` pointing to a shared PostgreSQL/MySQL cloud database (e.g., AWS RDS).
3. **Socket.io Adapter**: Configure the Socket.io adapter to use Redis (`@socket.io/redis-adapter`) to synchronize messages, rooms, and state across multiple backend Node processes seamlessly.
