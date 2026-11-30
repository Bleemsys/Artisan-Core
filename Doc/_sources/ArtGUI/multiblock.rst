Multi-block hex mesh panel
**************************

Use **Multi-block hex mesh** (``Gen_MultiBlockHexMesh``) to generate a
hexahedral volume mesh from a tetrahedral near-polycube mesh or from explicit
axis-aligned blocks. The Properties panel uses the same numbered sections,
input browsers and Preview/Apply footer as the other meshers.

Choose **+ Add step**, search for ``Multi-block hex mesh`` or
``Gen_MultiBlockHexMesh``, and select the operation under **Volume meshing**.
Select its workflow card to open the panel. Choose an Artisan backend that
supports this keyword before generating a mesh.

.. figure:: images/multiblock-panel.png
   :width: 100%
   :alt: Mapped-block properties with three selectable blocks, XYZ bounds and element counts, shared-face highlighting, resize handles and the Preview/Apply footer.

   Explicit mapped blocks with shared faces highlighted. The coloured blocks
   are input guides; use Preview mesh to compute the mesh.

Choose the input and method
===========================

**Input & output** accepts one input mode at a time:

* **Tet mesh**: choose an input tetrahedral mesh file or an available mesh ID
  produced by an earlier step. **View inputs** loads or evaluates that source
  for inspection. Opening the panel alone does not run automatic decomposition.
* **Explicit blocks**: edit the block list and its bounds in model units.
  This mode replaces the input mesh reference in the workflow parameters.

Set **Output mesh** to a mesh-container ID or a volume mesh file such as
``.inp``, ``.vtk``, ``.vtu`` or ``.med``. A container ID can be used by a later
operation; add **ExportMeshID** when you need to save that ID to a file.
Use a different file from the input mesh.

**Meshing method** controls how the input is discretized:

.. list-table::
   :widths: 25 75
   :header-rows: 1

   * - Method
     - Use
   * - **Cuboid union** (``CuboidUnion``)
     - With Tet mesh input, automatically discover and fit cuboids, discretize
       their union, and fit the resulting hex mesh to the input. With explicit
       blocks, mesh their union without a target-surface fit. Overlapping and
       partial-face cuboids are supported. Set a positive **Cell size**;
       all cuboids share that grid pitch.
   * - **Mapped blocks** (``Mapped``)
     - Use explicit, non-overlapping, axis-aligned blocks that meet along
       complete matching faces or edges. Set per-block XYZ **Elements** counts,
       or supply ``cell_size`` to derive missing counts. This mode does not
       perform automatic decomposition, padding or surface fitting.

Selecting **Mapped blocks** from Tet mesh mode switches to explicit blocks.
Changing the input mode or method edits the workflow; review the settings
before generating. Per-block element counts apply only to Mapped mode.

Edit and inspect blocks
=======================

In **Explicit blocks**, select a row in **Blocks**, or click a coloured block
in the viewport. The selected row exposes its optional **Block ID**, XYZ
**Min** and **Max** bounds, and, in Mapped mode, **Elements** counts. IDs must
be unique when provided. Every maximum must exceed its minimum; element
counts must be positive whole numbers.

**Add adjacent block** adds a block beside the selection, using its dimensions
and, when available, element counts. **Remove** deletes the selected block;
at least one block must remain.

Choose **Move** to use the workspace translation handles, or **Resize bounds**
to use the six face handles. In Mapped mode, Move translates the connected
block group together. Resizing a shared coordinate also updates connected
blocks that use it, keeping matching interfaces closed. Bounds that would
collapse a block or break the supported mapped layout are rejected.
Cuboid union edits affect the selected block independently.

Arrow keys adjust a focused handle; Shift increases the adjustment. Escape
cancels an active drag. **Undo** restores the previous panel edit.
**Revert** restores the settings captured when this panel's editing session
started. Save the project to retain parameter changes.

**Highlight shared faces** shows contacts between explicit blocks. This is a
display option, not a mesh-quality result. **Match intervals** in Mapped mode
lets Artisan increase shared tangential element counts to the maximum required
by each matching group. With it off, those counts must already match.

Automatic decomposition and quality
===================================

With Tet mesh input, **Discovery resolution** controls the sampling used to
identify cuboids; **Block limit** bounds the number of discovered cuboids.
Discovery resolution and output Cell size serve different purposes: increase
discovery resolution for missed features, and reduce cell size for a finer
output grid.

In Cuboid union mode, expand **Advanced settings** for fitting iterations,
padding, the cell limit, surface tolerance, minimum scaled Jacobian, feature
preservation and optimization weights. Leave optional values blank to use
the engine defaults. Surface fitting controls apply to Tet mesh input;
explicit blocks have no target surface to fit. See :doc:`../Conformal_02`
for parameter limits, defaults and method limitations.

Expand **Quality report** and choose an optional JSON filename. Its parent
directory must exist. The report records the available decomposition,
discretization and quality information for the selected method; on automatic
failure it can retain diagnostic information.

Preview, apply and compare
==========================

* **Source** shows the input mesh when one is supplied.
* **Blocks** shows editable explicit-block guides. With Tet mesh input,
  decomposition is computed by the backend rather than by the guide display.
* **Preview mesh** runs the workflow through this step and loads a temporary
  computed result. Preview mesh and report outputs are redirected to scratch
  files rather than the configured destinations.
* **Result** displays the computed result. Parameter or upstream changes mark
  an existing preview as needing an update; run Preview mesh again.
* **Apply mesh** runs through this step using the configured output mesh and
  report destinations. An ID output is retained for downstream operations.
* **Section view** toggles the viewer's display cut for inspection.

Block selection and guide display do not generate a mesh. Correct any
validation message before Preview or Apply. These actions stop at the meshing
step; run the complete workflow when you need downstream mapping or exports.
Recheck element validity after mapping a mesh back to the original geometry.

The bundled ``HexConformal_MultiBlock_LShape.json`` example demonstrates three
mapped blocks (52 hex elements and 117 nodes after interval matching).
``HexConformal_Cuboid_Automatic_LShape.json`` demonstrates automatic Tet input
(416 hex elements and 551 nodes with its supplied settings).
