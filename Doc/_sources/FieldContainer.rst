.. _gridfieldcontainer:

Grid Field Container
********************

Artisan provides an infrastructure for managing multiple grid fields within a unified container. Users can perform operations directly on these fields, which can then be reused for lattice construction or various geometric operations. Grid field shares the exactly same data structure with the lattice field. Data points with associated field values can be fitted into a field and stored in the container. These stored fields can then be referenced as variables within field-related expressions.

.. _named-field-operations:

Copy, check and combine named fields
====================================

Use ``Copy_GridField`` to save a snapshot, ``Check_GridField`` to inspect a
field, and ``OP_Boolean_GridField`` to combine two geometric fields. In ArtGUI,
open **Add step** and look in **Fields** for **Copy field**, **Check field** and
**Field Boolean**. Select the step in the workflow to edit its settings.

Selecting a field
-----------------

Use a field created or loaded before the current step. Field names are case
sensitive. The working fields refer to their values at that step in the workflow.

.. list-table:: Field references
   :header-rows: 1
   :widths: 44 56

   * - JSON reference
     - Field selected
   * - ``"Body"`` or ``{"Type": "Field", "ID": "Body"}``
     - The named field ``Body`` in the field container.
   * - ``{"Type": "Geometry"}``
     - The working geometry field. Select **Working geometry** in ArtGUI.
   * - ``"lattice"`` or ``{"Type": "Lattice"}``
     - The working lattice field. Select **Working lattice** in ArtGUI.

Use these commands in a workflow that fits in one calculation domain. If Artisan
reports that the model is split into multiple domains, increase ``Setup.memorylimit``
within the available memory or use a coarser sampling resolution where suitable.

.. index:: single: Copy_GridField

Copy_GridField
--------------

Create an independent snapshot of a field. For example, copy the working
geometry into ``OriginalBody`` before modifying the working field. The snapshot
retains the sampled values, grid coordinates and available field information.

.. code-block:: json

   {"Copy_GridField": {
     "input_field": {"Type": "Geometry"},
     "output_field": "OriginalBody"
   }}

.. list-table:: Copy settings
   :header-rows: 1
   :widths: 25 75

   * - Parameter
     - What it controls
   * - ``input_field``
     - Required. Field to copy.
   * - ``output_field``
     - Required. Destination field reference. Use a new name to keep a snapshot
       in the field container. Choose a different destination from the input.
   * - ``overwrite``
     - Optional. Default ``false``. Set to ``true`` to replace an existing field,
       including a working field. In ArtGUI, select **Replace existing field**.

A named snapshot can store geometric or other scalar data, including diagnostic
values such as NaN. Copying into a working field requires finite geometric values
on the active sampling grid. The copy keeps the input's sampling coordinates.

.. index:: single: Check_GridField

Check_GridField
---------------

Inspect a field's sample count, coordinate bounds, finite value range and
available field information. Use a compatibility check before a Boolean or
check whether a geometric field has a surface that can be extracted.

.. code-block:: json

   {"Check_GridField": {
     "input_field": "Body",
     "purpose": "boolean",
     "with_field": "Drill",
     "report_file": "./boolean-check.json"
   }}

.. list-table:: Check settings
   :header-rows: 1
   :widths: 25 75

   * - Parameter
     - What it controls
   * - ``input_field``
     - Required. Field to inspect or validate.
   * - ``purpose``
     - Optional. ``"inspect"`` (default) summarises samples and flags NaN and
       infinity. ``"boolean"`` checks geometric field values and alignment with
       the active sampling grid. ``"surface_export"`` checks whether a
       zero-level surface can be extracted.
   * - ``with_field``
     - Optional, for ``"boolean"`` only. Select a second operand to check both
       fields together, including unit compatibility where units are known.
   * - ``report_file``
     - Optional. Path for a JSON report. The destination folder must exist.
       If supplied, the report is saved even when a field fails the check.
   * - ``fail_on_error``
     - Optional. Default ``true``. A failed check stops the workflow. Use
       ``false`` to record the failure and continue with the next step.

The report status is ``pass``, ``warning`` or ``fail``. For example, two fields
can have matching sampling coordinates and still produce a warning when units
are unspecified. A shifted grid or non-finite geometric samples fail a Boolean
check. Use **Inspect values** to review a general scalar field.

.. index:: single: OP_Boolean_GridField

OP_Boolean_GridField
--------------------

Combine two geometric fields into a selected output. The difference example
removes the material inside ``Drill`` from ``Body`` and saves ``DrilledBody``.
Choose a new output name to keep both operands available for later steps.

.. code-block:: json

   {"OP_Boolean_GridField": {
     "operation": "Difference",
     "input_field": "Body",
     "tool_field": "Drill",
     "output_field": "DrilledBody"
   }}

.. list-table:: Boolean settings
   :header-rows: 1
   :widths: 25 75

   * - Parameter
     - What it controls
   * - ``operation``
     - Required. ``"Union"`` keeps material inside either field.
       ``"Difference"`` removes the tool field from the input field.
       ``"Intersection"`` keeps only the shared material.
   * - ``input_field``
     - Required. First operand, shown as **Base field** in ArtGUI.
   * - ``tool_field``
     - Required. Second operand. For a difference, this is the material to remove.
   * - ``output_field``
     - Required. Field reference for the result.
   * - ``k_factor``
     - Optional. Nonnegative smoothing factor. Default ``0.0`` produces a sharp
       Boolean. Increase it for a smoother transition where the fields meet.
   * - ``overwrite``
     - Optional. Default ``false``. Set to ``true`` to replace the selected
       destination if it already exists.

Both operands must contain finite geometric values on the same regular sampling
grid in model coordinates. Artisan uses negative values inside and zero on the
surface. Use geometric fields for the operands. Masks and scalar controls such
as cell size represent different quantities. The result describes a geometric
boundary. Its values may no longer represent physical distance from the surface.

Edit a named field with geometry
--------------------------------

``Add_Geometry``, ``Subtract_Geometry`` and ``Intersect_Geometry`` accept
an optional ``target_field``. Set it to the ID of an existing named geometric
field on the active sampling grid. The command uses that field as the first
operand and saves the result back to it after the operation succeeds.

.. code-block:: json

   {"Subtract_Geometry": {
     "target_field": "Housing",
     "Name": "Sphere",
     "Paras": {"ori": [4.0, 0.0, 0.0], "r": 1.5},
     "k_factor": 0.0
   }}

This step subtracts a sphere from ``Housing``. It accepts the usual geometry
source and smoothing settings. Use ``target_field`` by itself to select a named
destination, or use ``push2GeomField`` to select a working field. In ArtGUI,
select the named field under **Choose operation → Apply to**. To keep the
original field, first create a copy with ``Copy_GridField`` and edit the copy.

Offset a named field
--------------------

``OP_OffsetField`` and ``OP_Expr_OffsetField`` apply to the working lattice
field by default. To edit a different field, set the optional ``target_field``
to the ID of an existing geometric field on the active sampling grid. In
ArtGUI, use **Apply offset to**. The command saves back to the named field
after the offset succeeds.

.. code-block:: json

   {"OP_OffsetField": {
     "target_field": "Housing",
     "FieldFile": "Stress",
     "Min_Offset": 0.0,
     "Max_Offset": 0.5,
     "Fill": false
   }}

``FieldFile`` supplies the control values as a CSV file or a named grid field.
``OP_OffsetField`` maps them to the offset range and subtracts the mapped
values from the target. ``OP_Expr_OffsetField`` instead adds the values of
``expr`` to the target. For either command, ``Fill: true`` clips the result
against the working geometry field. A named offset requires one calculation
domain. Physical offset distances are meaningful where the target values
represent signed distance.

.. index:: single: Remove_GridField

Remove_GridField
----------------

Use ``Remove_GridField`` after the last step that needs a named grid field.
``FieldID`` is required and must identify a field that exists at that step.
In ArtGUI, choose **Add step → Fields → Remove field**, then select the field.

.. code-block:: json

   {"Remove_GridField": {"FieldID": "TemporaryField"}}

After this step, the name is available for a new field. If a later step still
needs the original field, move the removal after that step. Export the field
to HDF5 before removal if you want to keep a copy on disk. The command only
removes a named field from the container. It does not delete files or change
the working geometry or working lattice.

The :download:`RemoveAndReuse.json <../Src/Test_json/FieldContainer/FieldRouting/RemoveAndReuse.json>` example keeps a copy, removes the original field, and reuses its name.

Runnable field workflows
------------------------

Find the complete workflows in ``Test_json/FieldContainer/FieldRouting/``.
They use built-in shapes and write to ``Test_results``. If downloading a
workflow, place it in that example folder so its relative output paths resolve.

* :download:`CopyAndCheck.json <../Src/Test_json/FieldContainer/FieldRouting/CopyAndCheck.json>`
  copies the working box and writes a field report and HDF5 snapshot.
* :download:`BooleanDifference.json <../Src/Test_json/FieldContainer/FieldRouting/BooleanDifference.json>`
  checks a box and a cylindrical drill field, cuts a through-hole, and saves
  the result as STL and HDF5. The workflow loads the result into the working
  lattice before writing the STL.
* :download:`BooleanUnionIntersection.json <../Src/Test_json/FieldContainer/FieldRouting/BooleanUnionIntersection.json>`
  combines two overlapping spheres and saves the union and intersection as
  separate named fields in one HDF5 file.

Fit and reuse a scalar field
============================

The example :code:`.\\Test_json\\FieldContainer\\FitField\\FitField.json` demonstrates how to fit a field into the contain variable, perform the mathematical operation, export the field, and re-import the field. 

.. code-block:: json

    {"Setup":{  "Type" : "Sample",
                "Sample": {"Domain" : [[0.0,10.0],[0.0,10.0],[0.0,10.0]], "Shape": "Box"},
                "Geomfile": "",
                "Rot" : [0.0,0.0,0.0],
                "res":[0.1,0.1,0.1],
                "Padding": 2,
                "onGPU": false,
                "memorylimit": 1073741824000
                },
     "WorkFlow":{
          "1": {
                "OP_Fit_GridField":{
                     "inp_ptFieldFile": ".//Test_json//FieldContainer//FitField//cube_points_sdf.csv",
                     "out_gridFieldFile": "SphereSDF"
               }
		   },
          "2":{
                "OP_ExprOperation_GridField":{
                    "expression":"SphereSDF + 10",
                    "out_gridFieldFile": ".//Test_results//OPdGridField.csv"
            }
           },
           "3":{
                "ReadGridField":{
                    "inp_GridFieldFile": ".//Test_results//OPdGridField.csv",
                    "Gridfield_ID": "GridField"
            }
           },
           "4":{
                "OP_ExprOperation_GridField":{
                    "expression":"GridField + 1",
                    "out_gridFieldFile": ".//Test_results//OPdGridField_02.csv"
                }
           }
        },
     "PostProcess":{"CombineMeshes": true,
                "RemovePartitionMeshFile": false,
                "RemoveIsolatedParts": false, 
                "ExportLazPts": true}
    }

Above JSON workflow includes three keywords :code:`OP_Fit_GridField`, :code:`OP_ExprOperation_GridField` and :code:`ReadGridField`. Above workflow does the following operation.

 - Work item :code:`1` with :code:`ŌP_Fit_GridField` fits the data points into the grid field. 
 - Work item :code:`2` with :code:`OP_ExprOperation_GridField` conducts the mathematical operation on the fitted field, and exports the results field into a file.
 - Work item :code:`3` with :code:`ReadGridField` read the field back to grid field container.  
 - Work item :code:`4` with :code:`OP_ExprOperation_GridField` conduct another mathematical operation and export the field into a new file.

Please note that above keywords in the workflow were for demonstration purpose. The resultant field in these keywords can be ID for future reference. 

The parameters of :code:`ŌP_Fit_GridField` is explained below. 

.. list-table::
   :widths: 30 70
   :header-rows: 1

   * - Parameter
     - Details
   * - :code:`inp_ptFieldFile`
     - A file path string to the data points. 
   * - :code:`out_gridFieldFile`
     - A field id that can be referenced in future and this field saves the fitted data, or a file path string to export the fitted field data.

The parameters of :code:`OP_ExprOperation_GridField` is explained below. 

.. list-table::
   :widths: 30 70
   :header-rows: 1

   * - Parameter
     - Details
   * - :code:`expression`
     - mathematical expression. The field id can referenced in this expression. The supported mathematical functions are :code:`sin`, :code:`cos`, :code:`tan`, :code:`asin`, :code:`acos`, :code:`atan`, :code:`sinh`, :code:`cosh`, :code:`tanh`, :code:`exp`, :code:`log`, :code:`log10`, :code:`sqrt`, :code:`abs`, :code:`arcsin`, :code:`arccos`, :code:`arctan`. The supported constants are :code:`x`, :code:`y`, :code:`z` and :code:`pi`.
   * - :code:`out_gridFieldFile`
     - A fitted field id, or a file path string to export the fitted field data.

The parameter of :code:`ReadGridField` is explained below. 

.. list-table::
   :widths: 30 70
   :header-rows: 1

   * - Parameter
     - Details
   * - :code:`inp_GridFieldFile`
     - A file path string to the grid field file. 
   * - :code:`Gridfield_ID`
     - The required destination name for the loaded field in Artisan's grid-field container. Later operations reference this name.

Two exported field data files were generated, :code:`OPdGridField.csv` and :code:`OPdGridField_02.csv`, as shown below on the left and right, respectively. In :code:`OPdGridField_02.csv`, the field value was added :code:`1` to the value of the field :code:`OPdGridField.png`. This is exactly same as what defined in the workflow. 

.. image:: ./pictures/OPdGridField.png
   :width: 45%
   :align: left

.. image:: ./pictures/OPdGridField_02.png
   :width: 45%
   :align: right

In Artisan 0.2.14, the grid field container introduces support for defining field-driven TPMS lattices. Future development will focus on extending grid field capabilities to other keywords and applications.

For HDF5 export, file layout and readback, see
:ref:`HDF5 field snapshots` in the :ref:`export-guide` chapter.

For implicit-field morphing and geometry-region scalar fields, see :doc:`OPField_02`.

.. _resample-grid-field:

.. index:: single: Resample_GridField

Resample a field onto another grid
----------------------------------

``Resample_GridField`` evaluates an existing scalar field at the coordinates of
the current calculation grid or another named field. The input stays in model
coordinates; this operation changes sampling locations, not the physical size
or position of the field. The numerical routine runs in C++17 with OpenMP.

``input_field`` accepts the same references as ``Copy_GridField``: a named field
ID, ``lattice``, or a typed ``Field``, ``Geometry`` or ``Lattice`` reference.
``output_field`` must select an ordinary named field. It preserves the input
unless an existing destination is explicitly replaced with ``overwrite: true``.

.. list-table:: Resample_GridField parameters
   :header-rows: 1
   :widths: 25 75

   * - Parameter
     - Meaning
   * - ``input_field`` / ``output_field``
     - Required source reference and named destination.
   * - ``target_grid``
     - Required: ``{"type": "current"}``, or
       ``{"type": "field", "field_id": "Template"}``. A current target uses
       the actual calculation coordinates, including existing padding.
   * - ``method``
     - ``linear`` (default, trilinear) or ``nearest``. Nearest selects the lower
       coordinate on exact midpoint ties and is suitable for binary masks.
   * - ``outside``
     - ``error`` (default) rejects uncovered target points. ``constant`` requires
       an explicit finite ``fill_value`` representable in the source dtype.
   * - ``fill_value``
     - Required with ``outside: constant``; a finite numeric value for uncovered
       target points. Omit it when using ``outside: error``.
   * - ``overwrite``
     - Default false. Existing destinations require true, including in-place use.
   * - ``max_grid_points``
     - Output sample limit, default 10000000, minimum 8. It is not a total
       process-memory limit; input, output and coordinate storage coexist.
   * - ``batch_points``
     - Positive output batch size, default 262144. No full XYZ query array is
       constructed. The final output is still stored as a complete array.
   * - ``quality_report``
     - Optional JSON report filename; its parent directory must already exist.

Both grids must have finite, strictly increasing rectilinear axes in model
coordinates with at least two samples per axis. Uniform and nonuniform spacing
are supported. Source values must be finite float32 or float64 and retain their
dtype. Known conflicting coordinate units are rejected; units are not converted.
Targets extending beyond the source bounds require an explicit coverage policy.
Geometric constant filling requires a declared inside sign and an outside value
on the opposite side of zero. This does not reconstruct missing geometry.

The first release requires one calculation partition and a fully loaded source
grid. A selected HDF5 block supplies only its saved extent; blocks are not joined
automatically. Structured/deformed coordinates require a later dedicated method.

Interpolation does not restore exact signed distances. Changed geometric grids
are marked ``implicit_geometry`` with ``is_signed_distance: false``. Identical
grids use a value-preserving copy and retain known distance status. Coarsening
can remove thin features; finer sampling cannot recover missing input detail.
Linear interpolation is not a conservative transfer of integrated quantities.

The result is registered only after calculation, validation and any requested
report write succeed. Failure preserves the previous destination and successful
report. The SDK report is available as
``task.GenContainer["ResampleGridFieldReport"]`` and on the output entry as
``field_resample_report``. It records shape, bounds, outside count, output bytes,
value range, threading, batching and axes whose maximum interval increased.
It does not certify a surface error or final wall thickness.

See ``Test_json/FieldContainer/Resample/CreateCoarse.json`` followed by
``Test_json/FieldContainer/Resample/ResampleToCurrent.json`` for complete examples.

Using Resample field in ArtGUI
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

1. Open **Add step**, choose **Fields → Resample field**, and place it after
   the steps that create or load its source and reference fields.
2. Set **Source field** to the working geometry, working lattice or an earlier
   named field. Enter the named **Output field** to receive the result.
3. Set **Target grid** to **Current calculation grid**, or choose **Another
   field** and select its **Reference field**. The reference supplies sampling
   coordinates; its values are not copied to the result.
4. Choose **Linear** for continuous values or **Nearest** for binary masks and
   discrete values. Keep **Outside source** at **Stop with error** unless an
   explicit constant fill is appropriate. **Fill with a constant** reveals the
   required **Fill value**.
5. Expand **Advanced settings** when needed. **Replace existing field** enables
   overwriting a named destination. **Output sample limit** defaults to
   10000000 and **Batch size** to 262144. The optional **Report file** must end
   in ``.json`` and have an existing parent folder.
6. Click **Compute preview**. After a successful calculation, use **Source**
   and **Result** to compare fields in ArtGUI's existing **3D Workspace**.
   The source model remains available as context. Switching fields retains
   the camera, colour range and section position, clamping the section to the
   selected field's bounds where necessary.

The preview controls use the shared field viewer for slices, isosurfaces,
point probes and field visibility. Use **Show source mesh** when a source model
is loaded. **Show displayed grid** draws the grid of the displayed
slice; large fields may be sampled for display. It is not a display of every
stored grid point.

The preview runs through the selected resampling step and skips later steps.
It keeps a source snapshot, including when the destination replaces the source,
and saves the comparison fields in a temporary HDF5 file. Preview calculation
suppresses the optional report-file write; normal generation uses that setting.
Changes to the source, upstream steps or resampling settings mark the preview
as stale. Recompute it before judging the changed result.

JSON examples
~~~~~~~~~~~~~

The following workflow step aligns an already loaded ``Coarse`` field to the
current calculation grid, including its padding. Insert it after the source
field is available in ``WorkFlow``.

.. code-block:: json

   {
     "Resample_GridField": {
       "input_field": "Coarse",
       "output_field": "Aligned",
       "target_grid": {"type": "current"},
       "method": "linear",
       "outside": "error"
     }
   }

To use an earlier named field's coordinates, replace ``target_grid`` with
``{"type": "field", "field_id": "Template"}``. The field ``Template`` must
already exist. To fill target points beyond the source extent, set
``"outside": "constant"`` and supply ``"fill_value"``. For a binary mask,
``0.0`` can represent the background; geometric fields instead require a
nonzero value with the declared outside sign.

Run :download:`CreateCoarse.json <../Src/Test_json/FieldContainer/Resample/CreateCoarse.json>`
first, then :download:`ResampleToCurrent.json <../Src/Test_json/FieldContainer/Resample/ResampleToCurrent.json>`
from ``Test_json/FieldContainer/Resample/``. The second workflow reads
``coarse.h5``, creates ``Aligned`` and exports ``aligned.h5`` containing both
named fields, plus ``resample-quality.json``. Keep the workflows together in
that folder so their relative paths resolve.

.. _scalar-field-ramp:

Directional scalar ramps
========================

``Define_ScalarField_Ramp`` creates an independent named scalar field on the
current calculation grid. Use it for quantities such as sweep distance, twist
angle or a blending weight. It generates values only: applying displacement,
rotation or fixed/moving-region masks belongs to a subsequent operation.
The implementation is in ``Artisan/Field/scalar_field_ramp.py``.

At each model-space coordinate ``p``, the keyword evaluates::

   d = direction / length(direction)
   t = dot(p - origin, d)
   u = (t - input_range[0]) / (input_range[1] - input_range[0])
   f = (1 - g(u)) * output_range[0] + g(u) * output_range[1]

With the default ``outside_range: "Clamp"``, ``u`` is limited to ``[0, 1]``.
The three distributions are ``Linear``: ``g(u) = u``, ``Quadratic``:
``g(u) = u*u``, and ``Smoothstep``: ``g(u) = u*u*(3 - 2*u)``.
Smoothstep has zero slope at both ends of the clamped transition.
``outside_range: "Extrapolate"`` continues the selected polynomial beyond
the interval; quadratic and smoothstep continuation need not be monotone or
remain within the output range. Nonfinite results fail without replacing the
previous output field.

.. list-table:: Ramp parameters
   :header-rows: 1
   :widths: 25 25 50

   * - Parameter
     - Default
     - Meaning
   * - ``field_id``
     - Required
     - Named output field; an existing name is replaced after success.
   * - ``origin``
     - ``[0, 0, 0]``
     - Model-space point from which projected distance is measured.
   * - ``direction``
     - ``[0, 0, 1]``
     - Nonzero vector, normalized internally.
   * - ``input_range``
     - Required
     - Two increasing projected distances, in model coordinate units.
   * - ``output_range``
     - Required
     - Two finite scalar endpoint values; descending and constant ranges are allowed.
   * - ``distribution``
     - ``"Linear"``
     - ``"Linear"``, ``"Quadratic"`` or ``"Smoothstep"``.
   * - ``outside_range``
     - ``"Clamp"``
     - ``"Clamp"`` or ``"Extrapolate"``.
   * - ``value_units``
     - ``""``
     - Descriptive metadata, for example ``"mm"`` or ``"deg"``; no unit conversion.

``field_id`` must be an ordinary name, not ``lattice`` or a file path.
The output retains the current grid's coordinates, including padding, and is
marked ``field_meaning: "scalar"`` and ``is_signed_distance: false``.
Working geometry and lattice values are unchanged. Each calculation partition
uses the same model-space origin and direction. The result can be referenced by
name in ``OP_ExprOperation_GridField`` or exported with ``Export.GridFieldIDs``.

For a blade span aligned with model Z, this step generates a quadratic sweep
distance increasing from 0 to 20 over a span of 100::

   {
     "Define_ScalarField_Ramp": {
       "field_id": "SweepDistance",
       "input_range": [0, 100],
       "output_range": [0, 20],
       "distribution": "Quadratic",
       "value_units": "mm"
     }
   }

Run :download:`SweepTwist_Ramp.json <../Src/Test_json/FieldContainer/Ramp/SweepTwist_Ramp.json>`
for a complete workflow that exports ``SweepDistance`` and ``TwistAngle`` to
``SweepTwist_Ramp.h5``. Interpreting the model coordinates as millimetres, at
midspan (Z = 50) the fields give 5 mm sweep and 30 degrees twist. These are
control fields; the example does not deform a blade.
