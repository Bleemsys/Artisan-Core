# Public manual map

Use the bundled references for routine help. If more detail is needed, open the public manual supplied with the installed application. Original source files are not a requirement. Locate a chapter by title; HTML filenames below are navigation hints and may vary by release. Never copy source/build internals from a manual into a user response or shared skill.

## Locate the installed manual

ArtGUI installs one shared `manual` folder beside its executable. Read `manual/manifest.json` for the ArtGUI and Artisan documentation versions. Use `manual/rst/en/` or `manual/rst/zh-CN/` for text; the HTML edition is under `manual/html/` and opens from ArtGUI Help. These are public documentation files, not application implementation sources.

Prefer an explicit `manual_path` or `artgui_path` in the user's `artisan_config.json`. An ArtGUI path may identify its executable or program folder. The existing `artisan_path` continues to identify the backend; it may be in a different folder.

On Windows the installer records `InstallLocation` under `HKCU\Software\Bleemsys\ArtGUI`. Read that folder and append `manual`. For a portable copy or a moved installation, use the current ArtGUI folder supplied by the user. Do not hard-code a publisher's personal path or search for a development repository.

The optional Windows helper `scripts/find-manual.ps1 -ArtGUIPath <folder-or-exe> -AsJson` resolves explicit paths, local configuration, the installation registry entry and conventional install locations. It uses Windows PowerShell; Python is not required. If no copy is found, ask for the ArtGUI program folder once and save its `artgui_path` only when local configuration changes are authorized.

Convert the HTML hints below to RST paths by changing `.html` to `.rst` beneath the chosen language root. Search and read the relevant chapter rather than loading the whole manual. Check the manifest and installed backend version for release-specific behavior. The older compact references remain useful for navigation, but do not treat their historical version claim as validation of a newer release.

| User question | Manual chapter | Common HTML filename |
|---|---|---|
| Getting started, setup, simple infill | Introduction; Basics 01; Basics 02 | `Intro.html`, `QStart/QStart.html`, `GeomOPT/GeomOPT.html` |
| Desktop workbench | Tools; ArtGUI user guide | `OtherTools.html`, `ArtGUI.html`, `ArtGUI/quickstart.html` |
| A custom user-defined cell | Customization | `Customization/Customization.html` |
| Mesh-edge lattices | Mesh Lattice | `Mesh.html` |
| General meshing, containers | Meshing 01; Meshing 02 | `Mesher_01.html`, `Mesher_02.html` |
| Graded tet domains with conformal infill | Meshing 03; subsection 4 links to Conformal Lattice 01 | `GradedTetLattice.html` |
| Field-driven meshing | Field Driven Meshing | `Mesher_99.html` |
| Mesh processing | Mesh Process | `ProcMesh.html` |
| Tet/hex conformal lattices | Conformal Lattice 01; Conformal Lattice 02 | `Conformal.html`, `Conformal_02.html` |
| Scalar field creation and operations | Grid Field Container; Field Operation | `FieldContainer.html`, `OPField.html` |
| Surface export, HDF5 snapshots/readback, cleanup | Export, immediately after Compression | `Export.html` |
| Compressed design storage | Compression | `Compression.html` |
| Beam/shell analysis outputs | FEA Interface | `FEAInter.html` |
| An explicitly requested SDK integration | API Interface | `API.html` |
| Surface lattices, primitives, lines, transitions | Surface Lattice; Primitive Design; Line Structure; Lattice Transition | `SurfaceLattice.html`, `Primitive.html`, `LineStructure.html`, `TransLattice.html` |

In older manuals, Meshing 03 may still be titled Graded Tet Lattice, and HDF5 material may still be under Grid Field Container. Check available features against the installed build. Do not require a private development repository to reconcile release differences.
