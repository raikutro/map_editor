# TagPro Map Editor

A modern, high-performance, and extensible map editor for TagPro. Built from the ground up to support vector-based drafting, automated tile generation, and real-time collaboration.

## ✨ Key Features

- **Vector-First Workflow**: Draft maps using standard vector primitives (lines, rectangles, circles).
- **Automated Tile System**: Use "Vector Effects" to auto-generate tiles from vector geometry.
- **Layered Architecture**: Dedicated layers for Floor, Automatic Tiles, Manual Tiles, and Vectors.
- **Real-Time Collaboration**: Presence cursors and synchronized edits via Socket.io.
- **Smart Symmetry**: Built-in support for horizontal, vertical, and rotational symmetry.
- **Validation Engine**: Real-time feedback on map validity and gameplay optimization.

## 🛠 Tech Stack

- **Core**: React 19 + Vite 6
- **Graphics**: Hybrid Canvas (Tile Layers) & SVG (Vector/UI Overlays)
- **Serialization**: MessagePack + Pako (Gzip) for `.tpmv` files
- **Logic**: Multi-layered event system with reversible history (Undo/Redo)

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (latest LTS recommended)
- [Yarn](https://yarnpkg.com/) (v1.22.21+ recommended)

### Installation

```powershell
# Install dependencies
yarn install
```

### Development

```powershell
# Start the development server
yarn dev
```

The application will be available at `http://localhost:5173`.

## 📦 Hosting as a Submodule

This project is configured to support being hosted as a git submodule within a parent repository (e.g., a map collection site).

### Static Build

To generate a static version of the editor for hosting:

```powershell
yarn build
```

The output will be in the `dist/` directory. By default, it uses **relative paths** (`base: './'`), meaning the `dist/` folder can be served from any subdirectory (e.g., `https://example.com/map-editor/`).

### Deployment Example

1. Add this repo as a submodule: `git submodule add <repo-url> editor`
2. Build the project: `cd editor && yarn install && yarn build`
3. Point your web server to the `editor/dist` folder.

## 🏗 Architecture

For a deep dive into the technical design, class diagrams, and file formats, see:
👉 [**BLUEPRINT.md**](./BLUEPRINT.md)

## 📄 License

Private. All rights reserved.

