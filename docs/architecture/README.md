# Ping Architecture & Visual Documentation

This folder holds editable [Eraser.io](https://app.eraser.io) diagram definitions paired with the generated SVGs and the offline interactive presentation.

## Files

| File | Type | What it covers |
| :--- | :--- | :--- |
| [ping-architecture.eraser](ping-architecture.eraser) | Eraser.io Architecture DSL | 4-layer system diagram (React Client, Security/Edge, Express 5 + Socket.IO, MongoDB + GridFS + WebRTC) |
| [ping-workflows.eraser](ping-workflows.eraser) | Eraser.io Sequence DSL | Encrypted send & receipt lifecycle, reconnect sync, signed GridFS Range streaming, WebRTC calls, and 30s sweeper |
| [../assets/hero-banner.svg](../assets/hero-banner.svg) | Animated Dark SVG | Hero visual with Pingy mascot, exact metrics, and live encrypted pipeline |
| [../assets/architecture-flow.svg](../assets/architecture-flow.svg) | Animated Dark SVG | Full layered architecture with animated REST, Socket.IO, DB, and WebRTC paths |
| [../assets/wire-and-schema-layout.svg](../assets/wire-and-schema-layout.svg) | Animated Dark SVG | Byte/field layout for `e2e1.` envelopes, key derivation, signed media URLs, and receipt states |
| [../presentation/index.html](../presentation/index.html) | Interactive HTML Presentation | 8-slide offline glassmorphic walkthrough with live simulators and real Web Crypto / HMAC inspectors |

## How to Import & Edit in Eraser.io

1. Open [app.eraser.io](https://app.eraser.io) and click **New File**.
2. Create an **Architecture Diagram** (for `ping-architecture.eraser`) or a **Sequence Diagram** (for `ping-workflows.eraser`).
3. Switch to **Code** view and paste the full contents of the `.eraser` file.
4. Edit nodes, connections, or labels directly in code or on the canvas, then export PNG/SVG if needed.
