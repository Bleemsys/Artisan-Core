Define and reuse lattices
*************************

Integrated lattices such as ``Cubic`` and ``SchwarzDiamond`` are already
available in lattice-name selectors. Create a definition when you need your
own unit cell, a lattice based on a mesh, a conformal lattice, or a continuous
Spinodoid structure.

ArtGUI groups definitions in two sections of the Project panel:
**Mesh / Conformal lattices** and **Custom unit cells**. Definitions are stored
as ``Define_Lattice`` steps in the workflow JSON.

The **Custom unit cells** creation dialog also offers **Spinodoid structure**.
Spinodoid does not use a repeating reference cell.

Create a custom unit cell
=========================

#. Choose **+ Add** beside **Custom unit cells**.
#. Choose a definition type and a unique lattice name. Use a name without a
   path or ``.txt`` / ``.mld`` extension; do not reuse an integrated name.
#. Choose **Create definition**.
#. Fill in the definition's properties and choose **Apply definition**.
#. Choose **Add lattice step** to insert an ``Add_Lattice`` operation directly
   after the definition.
#. Edit the consuming operation's size, thickness, rotation, translation and
   Fill settings. Save the project.

.. list-table:: Custom unit-cell types
   :widths: 25 75
   :header-rows: 1

   * - Type
     - Inputs and checks
   * - Strut
     - Normalized node coordinates and pairs of zero-based node indices.
       Each connection refers to two entries in the node list.
   * - TPMS
     - X, Y and Z periods and an implicit expression.
   * - Field-driven TPMS
     - Periods and an expression using grid fields. Create those fields
       earlier in the workflow with ``OP_Fit_GridField``.
   * - Geometry
     - A closed, watertight geometry file defining the unit cell.
   * - Surface / plate
     - A surface mesh defining a plate unit cell.

Choose the reference domain to match how the cell will be used. **Hex** uses
the unit cube. **Tet** uses the standard tetrahedron: coordinates are
non-negative and X + Y + Z must not exceed 1. **Quad** and **Triangle** are for quadrilateral and triangular
surface-cell workflows respectively. A domain selection does not convert an incompatible
mesh into a compatible one.

Create a Spinodoid structure
============================

Spinodoid is a continuous random-field structure, not a repeating unit cell.
For topology illustrations, parameter meanings and a complete CPU workflow,
see :ref:`spinodoid-lattices`.

#. Choose **+ Add** beside **Custom unit cells** and select
   **Spinodoid structure** as the definition type. Enter a unique name and
   choose **Create definition** to open the **Spinodoid volume designer**.
#. Choose **Isotropic**, **Lamellar** or **Columnar**, set
   **Solid volume fraction (%)**, and, for the directional types, set
   **Cone half-angle (degrees)**. The designer percentage is stored as a
   fraction: 40% becomes ``density: 0.4``.
#. Set **Seed**, or choose **New realization** to change it. **Wave count**
   controls the random-field approximation rather than mesh resolution.
#. Inspect **Volume**, or choose **Section** and adjust its axis and position.
   Drag to orbit, scroll to zoom, and use **Fit volume** to frame the preview.
#. Choose **Apply and return** to keep the definition. An existing definition
   can be reopened with **Open Spinodoid volume designer** in Properties.
#. Choose **Use in Add_Lattice…** to insert a consuming step. Set its
   **Wavelength (model units)** and placement, keep ``thk`` at 0, and turn off
   GPU in Project settings. Save the project and generate the workflow.

.. figure:: images/spinodoid-designer.png
   :width: 100%
   :alt: Spinodoid volume designer showing a computed Columnar structure, 40 percent solid volume fraction, a 30-degree cone half-angle, seed 19 and 256 waves.

   The volume designer previews a Columnar realization. Structure parameters
   are on the right; the box, wavelengths and quality below the view are
   preview-only settings.

**Preview only** settings do not set placement in ``Add_Lattice`` and are not
saved in the Spinodoid definition. Set the final wavelengths in the consuming
step and the final geometry/domain and sampling in Project settings.
**Coarse**, **Standard** and **Fine** preview quality use 32, 64 and 96 sampling intervals
along the longest box axis. The preview requires at least four samples per
wavelength; increase quality or reduce the preview box if it is undersampled.

Changing structure or preview settings updates the temporary preview.
**Update preview** retries it explicitly. If a preview fails, the designer
shows the error and may retain a previous volume; that volume does not verify
the changed settings. Interactive preview supports up to 4096 waves; a valid
definition can still be applied without a successful preview. **Cancel**
does not apply edits, and asks whether to discard a changed draft.

Spinodoid definitions appear as **Spinodoid structures** in lattice selectors.
They have no reference-domain selector and cannot be chosen as the repeating
base cell of a conformal lattice.


Create a mesh or conformal lattice
==================================

#. Choose **+ Add** beside **Mesh / Conformal lattices**.
#. Choose **Mesh lattice** or **Conformal lattice**, supply a unique name,
   and create the definition.
#. Enter a mesh file or a mesh variable produced by an earlier workflow step.
#. For a conformal lattice, select its unit lattice: an integrated name,
   a project custom unit cell, or a ``.txt`` definition.
#. Set **Joint smoothing (k)**. Zero disables smoothing; larger values blend
   joints and add material.
#. Choose **Apply definition**, then **Add lattice step**.

Match a conformal unit cell's reference domain to its mesh: Hex and Tet cells
require the corresponding volume-mesh arrangement; surface workflows may
use Quad or Triangle cells matched to the surface mesh. A conformal definition refers to a separate unit cell, not
to itself or another mesh/conformal lattice definition.

.. important::

   For mesh and conformal lattices, the consuming operation's **size** is a
   computational search scale. Start near the mesh element size and check the
   intended workflow. It should not be interpreted as freely rescaling the
   underlying mesh. ArtGUI initially disables Fill for these operations.

Import existing definitions
===========================

Use **Import .mld…** for mesh/conformal definitions and **Import .txt…** for
custom unit cells. The imported definition becomes a workflow step that can
be edited in the Project panel.

When an opened workflow refers to external definition files, those references
appear in the corresponding Project section. Selecting one imports the
definition before its first consumer and replaces matching file references
with the new project definition name.

Paths inside imported definitions keep their original values. They do not
automatically become relative to the definition file's former folder.
Check them against the selected Artisan working directory; see :doc:`projects`.

Apply, rename and export
========================

Choose **Apply definition** before leaving a definition form. Save, JSON,
Generate, Add lattice step and Export also attempt to apply the displayed
definition, and stop if its entries are invalid.

Renaming an applied definition updates matching lattice-name references.
ArtGUI prevents removing a definition that is still used; first change or
remove its consuming operations. Keep mesh creation, grid fields and required
unit cells before the steps that need them.

Choose **Export definition…** to write a standalone ``.mld`` or ``.txt`` file
for reuse. The project keeps its inline definition too. Saving a workflow
does not automatically rewrite an external definition file.

Form checks help catch structural mistakes. Artisan still evaluates
expressions, checks input availability and mesh compatibility, and generates
the actual geometry. Review the result after any definition change.
