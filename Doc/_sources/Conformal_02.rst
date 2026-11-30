Conformal Lattice 02
********************

The hexahedral domain mesh determines how lattice cells are arranged and deformed inside a part. This chapter shows how to generate that mesh, fit it to a surface or map it between shapes, and use it for conformal infill. If you already have a suitable Hex8 mesh, see :doc:`Conformal` for the lattice definition.

For the theoretical background of the polycube based hex meshing algorithm, user may refer to the following published papers:

    1. Xianzhong Fang, Weiwei Xu, Hujun Bao, and Jin Huang. 2016. All-hex meshing using closed-form induced polycube. ACM Trans. Graph. 35, 4, Article 124 (July 2016), 9 pages. https://doi.org/10.1145/2897824.2925957

    2. Lingxiao Li, Paul Zhang, Dmitriy Smirnov, S. Mazdak Abulnaga, and Justin Solomon. 2021. Interactive all-hex meshing via cuboid decomposition. ACM Trans. Graph. 40, 6, Article 256 (December 2021), 17 pages. https://doi.org/10.1145/3478513.3480568

    3. Gregson, J., Sheffer, A. and Zhang, E. (2011), All-Hex Mesh Generation via Volumetric PolyCube Deformation. Computer Graphics Forum, 30: 1407-1416. https://doi.org/10.1111/j.1467-8659.2011.02015.x

Choose a hex meshing workflow
=============================

.. list-table::
   :header-rows: 1
   :widths: 43 57

   * - Starting point or goal
     - Keyword and use
   * - A box, cylinder, sphere or capped cone
     - Use a structured primitive mesher. See :doc:`Primitive`.
   * - Geometry suited to a Cartesian grid
     - ``Gen_BasicCartesianHexMesh`` builds a grid and can project boundary nodes. ``Gen_BasicCartesianHexMesh_MultiSize`` varies local spacing with attractors. ``Gen_HexMesh`` derives the grid bounds from the geometry and supports distance field layers.
   * - Surface-following layers
     - ``Gen_StackedLayerMesh`` builds hex layers from a quad surface mesh. See :doc:`Mesher_01`.
   * - Control the layout by region
     - ``Gen_MultiBlockHexMesh`` with explicit ``blocks``. Choose per-block counts with ``Mapped`` or common grid spacing with ``CuboidUnion``.
   * - A near-polycube Tet mesh
     - ``Gen_PolyCubeHexMesh`` fits a Cartesian seed. ``Gen_MultiBlockHexMesh`` with Tet input discovers and meshes a cuboid union.
   * - An existing hex mesh close to a target surface
     - Use ``Proc_Mesh_FitHexToSurface``. If the mesh lies in a polycube and you have corresponding Tet meshes, use ``Proc_Mesh_MappingHexElem`` to transfer it to design space.

Direct hex mesh generation
==========================

For an approximately Cartesian layout, start with ``Gen_BasicCartesianHexMesh``. Grid counts and bounds control the seed, and the selected cells and boundary projection determine the fit. Use ``Gen_BasicCartesianHexMesh_MultiSize`` for local spacing changes with attractors. ``Gen_HexMesh`` builds on the multi-size Cartesian generator using bounds derived from ``Geomfile``, target ``Size``, and optional displacement layers controlled by ``layerDepth`` and ``layerAttractionRatio``. See :doc:`Mesher_01` and :doc:`Mesher_99` for Cartesian projection and attractor settings. The ``Test_json/Test/BingDunDun_Infill_LR.json`` example uses ``Gen_HexMesh``.

For a regular shape, choose ``Gen_BoxMesh``, ``Gen_CylindricalMesh``, ``Gen_SphericalMesh``, or ``Gen_CappedConeMesh`` to follow its natural coordinate directions. For a shell-like domain, ``Gen_StackedLayerMesh`` builds one or more hex layers from a quad surface mesh. A primitive or imported mesh can also serve as the starting mesh for surface fitting.

Regional multi-block meshing
============================

Use explicit blocks to describe the initial mesh layout by region. An axis-aligned cuboid can represent a branch, a shoulder, or a segment of the part. Place interfaces near changes in direction or cross-section. Choose bounds in the coordinate system of the surface you intend to fit. When fitting to a polycube exterior, define the bounds in polycube coordinates.

.. list-table::
   :header-rows: 1
   :widths: 43 57

   * - Input and method
     - Layout and resolution
   * - ``blocks`` + ``Mapped``
     - Non-overlapping blocks with matching interfaces. Set ``num_elem`` per block, or use ``cell_size`` to derive missing counts.
   * - ``blocks`` + ``CuboidUnion``
     - Overlaps and partial-face contacts are supported. Bounds snap to a shared grid with one ``cell_size`` for the union.
   * - ``inp_meshfile`` + ``CuboidUnion``
     - Discovers cuboids from a Tet mesh and fits the hex result to its exterior.

Supply either ``blocks`` or ``inp_meshfile`` and give ``out_meshfile`` as a mesh ID or a volume mesh path such as INP, MED or VTU. With explicit blocks, use a separate fit or mapping step when the mesh needs to follow a curved target.

.. _legacy-explicit-mapped-blocks:

Explicit mapped blocks
----------------------

Select :code:`method: "Mapped"` to retain the original structured-block
algorithm and per-block :code:`num_elem: [nx,ny,nz]`. Blocks must be axis
aligned, non-overlapping and meet along complete matching faces/edges.
With :code:`match_intervals: true` (default), shared tangential counts increase
to the maximum in each equality group; false rejects mismatched counts.
Blocks without counts use :code:`ceil(length / cell_size)` per axis. No cuboid
discovery, common-grid snapping, padding or surface fitting runs in this mode.

:code:`HexConformal_MultiBlock_LShape.json` explicitly selects :code:`Mapped`
and retains its 52-hex, 117-node result. Existing explicit-block workflows that
use :code:`num_elem` should add this method field when upgrading.

.. code-block:: json

   {
     "Gen_MultiBlockHexMesh": {
       "method": "Mapped",
       "blocks": [
         {
           "id": "base",
           "bounds": [
             [
               0,
               10
             ],
             [
               0,
               10
             ],
             [
               0,
               10
             ]
           ],
           "num_elem": [
             2,
             2,
             2
           ]
         },
         {
           "id": "right",
           "bounds": [
             [
               10,
               20
             ],
             [
               0,
               10
             ],
             [
               0,
               10
             ]
           ],
           "num_elem": [
             3,
             2,
             2
           ]
         },
         {
           "id": "upper",
           "bounds": [
             [
               0,
               10
             ],
             [
               10,
               20
             ],
             [
               0,
               10
             ]
           ],
           "num_elem": [
             4,
             3,
             2
           ]
         }
       ],
       "out_meshfile": "LShapeHex",
       "match_intervals": true
     }
   }

In this L-shape, ``base`` shares an X-normal face with ``right``, so their Y and Z counts must agree. It also shares a Y-normal face with ``upper``. Interval matching raises the X count of ``base`` from 2 to 4 on that interface.

Explicit cuboid union
---------------------

Use this mode when regional cuboids overlap or meet along part of a face. Give each block ``bounds`` as ``[[xmin,xmax],[ymin,ymax],[zmin,zmax]]`` and, optionally, a unique ``id``. Set a common ``cell_size`` and align ``grid_origin`` and the spacing so narrow regions survive snapping. The crank-handle explicit-block example fits this seed to the polycube exterior before pulling it back to the original shape.

ArtGUI panel
------------

ArtGUI provides a dedicated **Multi-block hex mesh** panel for this keyword.
For input modes, interactive block editing, shared-face resizing, Undo and
Preview/Apply, see :doc:`ArtGUI/multiblock`. The panel edits these same workflow
parameters; coloured block guides are not a computed mesh.

.. _polycube-workflow-additions:

.. _new-options-for-the-polycube-workflow:

Polycube-based hex meshing
==========================

Use the polycube route when an axis-aligned intermediate shape makes the part easier to mesh. Import a suitable Tet mesh or create one with ``Gen_TetMesh_Adaptive``. Its ``sampling_size`` sets the initial sampling, ``hsiz`` sets the target size, and ``adaptive`` enables local controls such as ``surface_size`` and ``feature_size``. Keep both Tet configurations for pullback. Choose one of the three hex meshing options below after deformation.

.. _polycube-generation:

Deform the Tet mesh into a polycube
-----------------------------------

This is the first step in the process. Polycube generation transforms the given tetrahedral mesh into a near-polycube shape. At a later stage, users can utilize other meshing tools available in Artisan, such as Cartesian meshers, to create a more fitted mesh for this transformed shape. Here uses the crank handle model as example to create the polycube shape. The example file is :code:`HexConformal_Step01_Polycube.json`.

.. code-block:: json

    {"Setup":{  "Type" : "Geometry",
                "Geomfile": ".//sample-obj//crank_handle.stl",
                "Rot" : [0.0,0.0,0.0],
                "res":[1.0,1.0,1.0],
		             "Padding": 5,
                "onGPU": false,
                "memorylimit": 16106127360
                },
     "WorkFlow":{
           "1": {"Proc_Mesh_PolyCube":{
                    "inp_meshfile": ".//sample-obj//crank_handle.inp", 
                    "out_meshfile": ".//Test_results//crank_handle_polycube.inp",                                         
                    "cube": 500.0,
                    "smoothness": 10.0,
                    "distortion_angle": 10.0,
                    "distortion_volume": 10.0,
                    "max_iteration": 200,
                    "minimum_jacobian": 0.001,
                    "continuation_steps": 3,
                    "ftol": 1e-8,
                    "gtol": 1e-6,
                    "quality_report": ".//Test_results//crank_handle_polycube_quality.json"
                    }
               },
           "2": {
            "Proc_Mesh_ExtractSurf": {
                "inp_meshfile": ".//Test_results//crank_handle_polycube.inp",
                "out_meshfile": ".//Test_results//crank_handle_polycube_exterior.stl",
                "isSplitTris": false,
                "Elem_Type": "Tet"
                }
               }
            },
     "PostProcess":{"CombineMeshes": true,
                "RemovePartitionMeshFile": false,
                "RemoveIsolatedParts": false, 
                "ExportLazPts": false}
 }

The JSON configuration above generates a polycube shape and extracts its exterior
triangular mesh. :code:`Proc_Mesh_PolyCube` combines cubeness, distortion and surface
smoothness in a feasible L-BFGS optimizer. The C++ implementation caches reference
geometry and computes finite-difference derivatives from only the affected faces
and tetrahedra. Coordinates are normalized internally and restored before export.

.. list-table:: 
   :widths: 30 70
   :header-rows: 1

   * - Parameter
     - Details
   * - :code:`inp_meshfile`
     - input tetrahedral mesh file path and file name.
   * - :code:`out_meshfile` 
     - file path and name for the resulting polycube shape mesh. 
   * - :code:`cube`
     - a float number controlling the weight of cubeness in the deformation. 
   * - :code:`smoothness`
     - Nonnegative surface-smoothness weight. The example uses 10; tune relative to the other weights.
   * - :code:`distortion_angle`
     - Nonnegative shape-distortion weight. The example uses 10.
   * - :code:`distortion_volume`
     - Nonnegative volume-distortion weight. The example uses 10.
   * - :code:`max_iteration`
     - Total iteration budget across continuation stages; stages do not multiply this budget.
   * - :code:`minimum_jacobian`
     - Optional minimum signed volume ratio to each original tetrahedron, strictly between 0 and 1; default 0.001. This is not a scaled Jacobian or an absolute mesh volume.
   * - :code:`continuation_steps`
     - Optional positive integer; default 3. Cubeness increases geometrically from 1% to 100% of the requested weight. Use 1 to apply the target weight immediately. The stage count is capped by the iteration budget.
   * - :code:`ftol`
     - Optional relative energy-reduction tolerance; default 1e-8. The objective is divided by max(1, all target weights) before applying this tolerance. A heavily restricted feasible step cannot by itself trigger this stopping rule. Set 0 to disable the small-positive-reduction criterion.
   * - :code:`gtol`
     - Optional gradient infinity-norm tolerance; default 1e-6. Applies to normalized coordinates and the scaled objective.
   * - :code:`quality_report`
     - Optional JSON report path; default empty (no report file). Its parent directory must exist.

Every accepted step is checked along its entire path using a cubic Bernstein
bound on each tetrahedron's relative determinant. When thin tetrahedra restrict a
step, a local direction adjustment allows other regions to keep moving. The same
determinant check also applies to adjusted directions. The original reference
mesh and its vertex connectivity remain fixed throughout all stages.

Invalid input (degenerate elements, non-manifold faces, or folded adjacent tets)
is rejected before export. These checks and the determinant floor prevent local
inversions; they do not certify the absence of collisions between distant mesh
regions. The keyword does not repair an already folded input mesh.

On an iteration limit or stalled search, the keyword returns a valid partial
deformation and logs a warning. Inspect its alignment before generating hexes.
The report distinguishes :code:`converged` from :code:`valid`, and contains stage
energies, stopping reasons, minimum volume ratio, volume-ratio percentiles
(0, 5, 50, 95, 100), the worst tetrahedron indices (zero-based), cubeness and mean
axis-deviation angle, accepted-step history, backtracks and elapsed time.
Convergence is a numerical stopping condition, not a guarantee of a perfect
polycube. Extremely large cubeness weights can force the solution against the
determinant floor; start with the balanced weights shown above.

Existing JSON files remain accepted. To use the Python safeguards from a packaged
:code:`ArtisanMain.exe`, rebuild that executable after updating the source; replacing
:code:`Snippetslib.pyd` alone updates only the native calculations.

Below shows comparison between the original crank handle model, and the generated polycube shape of the given mesh. The exterior triangle mesh will be then used for creating Cartesian mesh. 


.. image:: ./pictures/crank_handle.png

.. image:: ./pictures/PolyCube.png

Polycube Hex Meshing: CartesianFit
----------------------------------

The keyword :code:`Gen_PolyCubeHexMesh` generates Hex elements from a valid
**deformed polycube Tet mesh**. Version 2 uses the same grid generator and
cell-selection code as :code:`Gen_BasicCartesianHexMesh`, with its direct
projection disabled. It then fits the boundary and explicitly improves cell
shape and spacing. The legacy keyword itself is unchanged.

Bounds and the exterior surface come from the input Tet mesh. An intermediate
STL is optional. The combined example is
:code:`.//Test_json//ConformalLattice//HexConformal//HexConformal_AdaptiveTet_CartesianFit_AllSteps.json`.
Relative paths are resolved from :code:`Src`.
The original and deformed Tet meshes used in the later mapping step must have
matching connectivity. Folded background tetrahedra must be repaired upstream.

.. code-block:: json

    {
      "Gen_PolyCubeHexMesh": {
        "inp_meshfile": ".//Test_results//crank_handle_polycube.inp",
        "out_meshfile": ".//Test_results//crank_handle_polycube_mesh.med",
        "cell_size": [2.0, 2.0, 2.0],
        "numCoverNodes": -1,
        "max_iteration": 100,
        "quality_iterations": 40,
        "preserve_features": true,
        "feature_angle": 45.0,
        "size_weight": 0.1,
        "min_scaled_jacobian": 0.1,
        "surface_tolerance": 0.5,
        "quality_report": ".//Test_results//crank_handle_polycube_hex_quality.json"
      }
    }

.. list-table:: CartesianFit parameters
   :widths: 28 72
   :header-rows: 1

   * - Parameter
     - Meaning
   * - :code:`inp_meshfile`, :code:`out_meshfile`
     - Required Tet input and Hex output, as paths or mesh-container IDs. Hex files need a volume format such as INP, MED, VTK or VTU.
   * - :code:`cell_size`
     - Required positive scalar or three positive sizes in geometry units. Grid counts are rounded up and spacing adjusted down to the automatic bounds. Anisotropic requested sizes are respected by the optimization target.
   * - :code:`method`, :code:`bounds`
     - :code:`CartesianFit` and :code:`Auto` only; both remain the defaults. Bounds ignore unused Tet vertices. Manual rotated grids are not exposed by this keyword.
   * - :code:`numCoverNodes`
     - Integer from -1 to 8, using the legacy cell-selection rule. Default -1 selects by cell centre and preserves the earlier keyword's selection convention. Values 0..8 select cells with at least that many corners inside/on the geometry; 0 retains the bounding grid. Use 2 to match that setting in legacy workflows. Selection choices can change topology or make fitting impossible.
   * - :code:`max_iteration`
     - Maximum boundary-fitting iterations; default 100. Fitting also distributes boundary displacement through interior nodes.
   * - :code:`quality_iterations`
     - Maximum additional shape/spacing optimization iterations after a successful fit; default 40. Set 0 for fitting only. Optimization may stop early when no admissible improving move is found.
   * - :code:`preserve_features`
     - Default true. Associates boundary nodes with surface patches, feature curves and corners. Associations are local heuristics; the report identifies unmatched input corners. False uses unrestricted closest-surface fitting without feature associations.
   * - :code:`feature_angle`
     - Sharp-edge normal-angle threshold in degrees; default 45, strictly between 0 and 180. Smaller angles detect more features, including possible triangulation noise.
   * - :code:`size_weight`
     - Nonnegative weight on squared log-volume error relative to the initial Cartesian cell volume; default 0.1. Shape improvement remains active when this is 0.
   * - :code:`smoothness`
     - Positive weight, default 0.05. Penalizes changes to seed edge vectors during fitting and differences in neighbouring log-volumes during quality improvement.
   * - :code:`min_scaled_jacobian`
     - Quality floor at 27 sample points per cell; default 0.1, strictly between 0 and 1. The quality stage also retains the fitted mesh's minimum, allowing only 1e-9 numerical slack.
   * - :code:`surface_tolerance`
     - Maximum sampled surface distance in both directions, in geometry units. Default is one quarter of the smallest requested cell size. Samples include vertices, edge midpoints and face centres; this is not a Hausdorff bound.
   * - :code:`max_cells`
     - Maximum cells in the entire bounding grid before selection; default 250000.
   * - :code:`quality_report`
     - Optional JSON path; default empty. Its parent must exist. Diagnostics are also available as :code:`WorkFlow.LastHexMeshReport`.

The seed is compacted to remove unused vertices. Boundary faces are found by
face incidence, and closed-manifold checks and boundary component/Euler
signatures guard against obvious topology changes. The selected connectivity
stays fixed throughout fitting and optimization.

Fitting uses bidirectional closest-point distances and a sparse deformation
solve. Target triangles are grouped into patches across non-sharp edges. Patch
incidence on the seed boundary distinguishes true geometric features from
Cartesian staircase edges. Feature curves are divided at geometric corners.

Exact projection of every staircase boundary face onto a plane can collapse
hexes when connectivity is fixed. Quality-stage projection therefore allows
patch nodes within half the surface tolerance of their assigned patch and
curve nodes within one quarter of that tolerance of their assigned curve.
Matched corners have exact target positions in proposed moves. During guarded
fitting, partial moves may leave corner residuals; acceptance allows these
within the same quarter-tolerance feature band. The report gives actual feature
and corner residuals. This is tolerance-controlled feature fitting, not a claim
of exact feature preservation. Every accepted final mesh must still satisfy
the bidirectional surface tolerance. Unmatched features can require a finer grid.

The second stage runs even when no boundary fitting was needed. Its objective
combines mean-ratio shape distortion, squared log-volume error, a smooth
worst-cell emphasis and neighbouring volume grading. Jacobians are measured
relative to the initial grid spacing, so intentional anisotropy is not treated
as an error. Analytic derivatives drive projected, preconditioned descent.
Every accepted quality move lowers this objective while preserving the fit
tolerance and the fitted minimum scaled Jacobian. This does not guarantee that
every individual quality statistic improves or that the global optimum is found.

Both stages shorten or reject moves that violate the quality floor or a
conservative whole-cell determinant check. This check requires all 27 Bernstein
coefficients of the triquadratic determinant to be positive with a numerical
margin. It can reject a valid cell; checking corner determinants alone would
be insufficient. Geometry and optimization use normalized float64 coordinates.
Open3D chooses candidate triangles in float32; closest points on those triangles
are recomputed in float64. Reverse surface queries triangulate boundary quads,
which approximates warped bilinear faces.

Reports include initial, fitted and final quality, surface errors, feature
associations and residuals, fitting/optimization stop reasons, objective change,
and iteration/backtracking counts. Aspect ratio uses the ratio of largest to
smallest Jacobian singular values, sampled at 27 points. Cell volumes use exact
tensor Simpson integration of the determinant; their coefficient of variation
measures size distribution. Aspect ratio complements scaled Jacobian: an
elongated orthogonal box still has scaled Jacobian one.

If fitting fails, the operation writes its failure report when requested and
raises an error without replacing the output mesh. Invalid inputs or invalid
initial topology raise errors before fitting. If fitting succeeds but further
quality improvement is blocked, it returns the last acceptable fitted mesh
and records why optimization stopped.

.. note::
   This implementation does not add padding, change connectivity, perform
   cuboid decomposition, or optimize the later mapping to the original shape.
   It does not certify global non-overlap or resolve features below the grid
   spacing. Local validity of the polycube Hex mesh does not guarantee validity
   after mapping. Inspect that mesh separately. Reducing cell size can help;
   fixed-connectivity fitting is not guaranteed to succeed at every resolution.
   :code:`CuboidLayout` is not available.

Surface fitting and distortion objectives are informed by Li et al. (2021),
*Interactive All-Hex Meshing via Cuboid Decomposition*, sections 4.3-4.4,
https://arxiv.org/abs/2109.06279. This is an independent Cartesian implementation,
not a reproduction of the complete paper's algorithm.
The whole-cell determinant test follows the Bernstein-bound principle in
Johnen, Weill and Remacle (2017), *Robust and efficient validation of the linear
hexahedral element*, https://doi.org/10.1016/j.proeng.2017.09.809.

Automatic cuboid decomposition hex meshing
------------------------------------------

Give :code:`Gen_MultiBlockHexMesh` a near-polycube Tet mesh via :code:`inp_meshfile` and set a positive :code:`cell_size`. The default :code:`CuboidUnion` discovers and fits the cuboids, then fits the generated hex boundary to the Tet exterior.

The implementation adapts the cuboid placement, fitting and discretization in
Li et al., `Interactive all-hex meshing via cuboid decomposition (2021)
<https://doi.org/10.1145/3478513.3480568>`_. The paper describes an interactive
system. Artisan runs these stages automatically:

1. Sample the input volume and repeatedly add the largest uncovered interior
   cuboid, using the volume heuristic in Appendix A.1.
2. Fit all cuboid bounds to sampled signed distances. The objective penalizes
   exterior distance discrepancies and positive interior gaps (equations 6-7).
   Cuboids may overlap during fitting.
3. Snap cuboid corners to one common grid and mesh their union, sharing node
   IDs at every interface. Partial-face contacts and overlapping cuboids are
   supported; each occupied grid cell is emitted once.
4. Insert one inward padding layer around the entire boundary, then fit the
   padded hex mesh to the input near-polycube using Artisan's guarded
   :code:`CartesianFit` surface and quality optimization.

Cuboid placement, projected-gradient fitting, union meshing and padding run in
C++; Python supplies distance queries and calls the native functions
:code:`Snippetslib.decompose_cuboids` and
:code:`Snippetslib.generate_cuboid_union_hex`. This is an independent CPU
adaptation, not a reproduction of the paper's interactive tools, exact
deformation optimizer or optimized pullback.

Replace the Cartesian hex-generation step in the crank-handle workflow with:

.. code-block:: json

   {
     "Gen_MultiBlockHexMesh": {
       "inp_meshfile": "./Test_results/crank_handle_polycube.inp",
       "out_meshfile": "./Test_results/crank_handle_polycube_mesh.med",
       "method": "CuboidUnion",
       "cell_size": [2.0, 2.0, 2.0],
       "decomposition_resolution": 32,
       "max_blocks": 64,
       "cuboid_iterations": 60,
       "padding_fraction": 0.15,
       "max_cells": 250000,
       "min_scaled_jacobian": 0.1,
       "surface_tolerance": 6.5,
       "quality_report": "./Test_results/crank_handle_polycube_hex_quality.json"
     }
   }

The mapping step can continue to read the same output path. Recheck element
validity after :code:`Proc_Mesh_MappingHexElem`: this operation is separate and
the validity of the near-polycube mesh does not guarantee a valid pulled-back
mesh. A previously packaged executable must be rebuilt with both the changed
Python modules and the updated native library.

.. list-table:: CuboidUnion controls
   :widths: 25 75
   :header-rows: 1

   * - Parameter
     - Meaning
   * - :code:`inp_meshfile`
     - Input Tet mesh path or mesh-container ID. Supply exactly one of this
       parameter and :code:`blocks`.
   * - :code:`blocks`
     - Optional explicit cuboids instead of automatic decomposition. Each has
       :code:`bounds: [[xmin,xmax],[ymin,ymax],[zmin,zmax]]` and an optional
       unique string :code:`id`. This mode meshes the union without a target
       surface fit. Per-block :code:`num_elem` is exclusive to :code:`Mapped`.
   * - :code:`out_meshfile`
     - Required volume mesh path or container ID. Examples: :code:`.inp`,
       :code:`.vtk`, :code:`.vtu`, :code:`.med`.
   * - :code:`cell_size`
     - Required positive scalar or three-vector, in input geometry units.
       All cuboids use this pitch. Anisotropic spacing is an Artisan extension
       to the paper's regular cubic grid.
   * - :code:`grid_origin`
     - Optional three-vector controlling the snapping grid. Defaults to the
       input bounding-box minimum (or the minimum explicit cuboid bounds).
   * - :code:`decomposition_resolution`
     - Integer 4-64, default 32. Maximum grid count along the longest input
       axis, with proportionate counts on the others. This controls cuboid
       discovery, independently of output :code:`cell_size`.
   * - :code:`max_blocks`
     - Integer 1-512, default 64. Fail with a report if interior samples remain
       uncovered after this many automatically placed cuboids.
   * - :code:`cuboid_iterations`
     - Integer 0-1000, default 60. Maximum projected-descent fitting iterations;
       zero retains the automatically placed cuboid bounds.
   * - :code:`outside_weight`, :code:`inside_weight`
     - Positive cuboid objective weights, default 1 and 10. Coordinates are
       normalized for this stage; reported energy is in normalized units.
   * - :code:`padding_fraction`
     - Number in [0,0.5), default 0.15. Initial inward displacement relative
       to the grid pitch on a flat face. Backtracking reduces displacement if
       needed to certify positive elements. Zero disables padding.
   * - :code:`max_cells`
     - Positive integer, default 250000. Includes both union cells and padding.
   * - :code:`max_iteration`, :code:`quality_iterations`
     - Surface fitting and quality optimization budgets, default 100 and 40.
   * - :code:`surface_tolerance`, :code:`min_scaled_jacobian`
     - Required fit/quality thresholds. Defaults are 0.25 times the smallest
       cell size and 0.1. Failure to reach these prevents mesh export.
   * - :code:`smoothness`, :code:`preserve_features`, :code:`feature_angle`, :code:`size_weight`
     - Existing Artisan surface/quality controls: defaults 0.05, true, 45 and
       0.1. They apply to mesh input, after cuboid discretization and padding.
   * - :code:`quality_report`
     - Optional JSON path with an existing parent directory. Saves fitted
       cuboids, fitting energy history, snapping and padding statistics,
       topology signatures, final quality and sampled surface errors. On
       automatic meshing failure, saves available diagnostics without
       replacing an existing output mesh.

Sub-grid cuboids can disappear during automatic snapping; their zero-based
indices appear in :code:`discretization.collapsed_block_indices`. Explicit
block input rejects collapsed cuboids. Non-manifold unions and changes in the
boundary component/Euler signature are rejected. Reduce :code:`cell_size` for
lost narrow features, or increase :code:`decomposition_resolution` when the
discovery grid misses them. These checks do not prove topology equivalence or
absence of global self-intersection. Positivity is certified throughout each
trilinear element using a sufficient Bernstein determinant bound; quality and
surface-distance measures are sampled.

Runnable examples in :code:`Src/Test_json/ConformalLattice/HexConformal`:

* :code:`HexConformal_Cuboid_Automatic_LShape.json` reads the adjacent
  :code:`LShape_Cuboid_input.inp` (18 tets), discovers two cuboids and exports
  416 hexes and 551 nodes, including 224 padding cells. It needs no external
  geometry and runs beside its JSON with :code:`JsonWorkDir: true`.
* :code:`HexConformal_AdaptiveTet_MultiBlock_AllSteps.json` is the complete
  crank-handle workflow with step 4 changed to automatic cuboid meshing. It
  retains :code:`JsonWorkDir: false`; run from the Artisan data directory
  containing :code:`sample-obj`, :code:`Test_json` and :code:`Test_results`.

For Python callers:

.. code-block:: python

   from Artisan.gmesh.cuboidhex import CuboidHexMesher

   mesher = CuboidHexMesher(tet_nodes, tets, cell_size=[2., 2., 2.])
   nodes, hexes = mesher.GenMesh()
   report = mesher.report

:code:`WorkFlow.Gen_MultiBlockHexMesh` returns nodes and connectivity and stores
its report in :code:`LastMultiBlockHexMeshReport`.

Cartesian Meshing
-----------------

The example file :code:`HexConformal_Step02_CartesianMesh.json` demonstrates the use of an existing Artisan keyword to generate a Cartesian mesh. Users can opt for other Cartesian mesher in Artisan to better suit their specific requirements, such as achieving locally varying mesh sizes or different element densities.

.. code-block:: json

    {
    "Setup": {
      "Type": "Geometry",
      "Geomfile": ".//sample-obj//crank_handle.stl",
      "Rot": [0.0, 0.0, 0.0],
      "res": [1.0, 1.0, 1.0],
      "Padding": 5,
      "onGPU": false,
      "memorylimit": 16106127360
    },
    "WorkFlow": {
      "1": {
        "Gen_BasicCartesianHexMesh": {
          "num_elem": [15, 30, 25],
          "x_range": [0.0, 24.0],
          "y_range": [0.0, 78.0],
          "z_range": [0.0, 80.0],
          "ori": [-12.0, -12.0, -80.0],
          "Normal": [0.0, 0.0, 1.0],
          "z_angle": 0.0,
          "Meshfile": ".//Test_results//crank_handle_polycube_mesh.med",
          "Geomfile": ".//Test_results//crank_handle_polycube_exterior.stl",
          "numPrjLayers": 1,
          "LayerDepth": 2.0,
          "numCoverNodes": 2
        }
      }
    },
    "PostProcess": {
      "CombineMeshes": true,
      "RemovePartitionMeshFile": false,
      "RemoveIsolatedParts": false,
      "ExportLazPts": false
    }
  }
  

.. image:: ./pictures/PolyCubeMesh.png

Fit and map hex meshes
======================

Fit an existing hex mesh to a surface
-------------------------------------

``Proc_Mesh_FitHexToSurface`` moves boundary nodes toward a closed triangle surface and propagates their displacement to the interior with radial basis function (RBF) interpolation. The Hex8 connectivity stays fixed. The starting boundary and target must have compatible topology, including matching connected-component and Euler signatures. Start with a valid seed close to the target. For direct fitting, use the design surface. For a polycube pullback workflow, fit to the polycube exterior before mapping to the original shape.

.. list-table::
   :header-rows: 1
   :widths: 43 57

   * - Parameter
     - Meaning
   * - ``inp_source_meshfile``
     - Source Hex8 volume mesh path or mesh ID.
   * - ``inp_target_meshfile``
     - Target triangle surface path or mesh ID. Defaults to ``Setup.Geomfile`` when omitted.
   * - ``out_meshfile``
     - Destination volume mesh path or mesh ID.
   * - ``surface_tolerance``
     - Allowed sampled surface error in model units, checked in both directions. Default is one quarter of the median seed edge length.
   * - ``min_scaled_jacobian``, ``max_iteration``
     - Scaled Jacobian floor (default 0.10) and iteration limit (default 50).
   * - ``quality_report``
     - Optional JSON report path. Its parent directory must exist.

This step in ``HexFitToCylinder.json`` reads the ``HexSeed`` mesh ID from ``Gen_BoxMesh`` and fits it directly to the cylinder:

.. code-block:: json

   {
     "Proc_Mesh_FitHexToSurface": {
       "inp_source_meshfile": "HexSeed",
       "inp_target_meshfile": "./sample-obj/Cylinder.STL",
       "out_meshfile": "./Test_results/HexFitToCylinder.vtu",
       "surface_tolerance": 0.035,
       "min_scaled_jacobian": 0.25,
       "quality_report": "./Test_results/HexFitToCylinder.json"
     }
   }

For geometry-distance-field projection and interior size adjustment on an existing hex mesh, see ``Gen_ExtHexMesh_Geomfield`` in :doc:`Mesher_99`.

Pull back Transformation
------------------------

``Proc_Mesh_MappingHexElem`` transfers an existing hex mesh between corresponding tetrahedral configurations. The two Tet meshes must have the same node numbering and element connectivity. For a pullback, ``inp_original_meshfile`` is the source Tet mesh in polycube coordinates, and ``inp_deformed_meshfile`` is the destination Tet mesh in design coordinates. ``inp_Hex_meshfile`` is the hex mesh in the source coordinate system. ``out_meshfile`` receives the mapped hex mesh.

``Barycentric`` is the default mapping. ``OptimizedPullback`` uses the Tet correspondence and optimizes the mapped result against the target surface. Its ``inp_target_meshfile`` can point to the original design STL to fit that surface directly. If omitted, it uses the destination Tet exterior. The optimized route supports ``surface_tolerance``, ``min_scaled_jacobian`` (default 0.10), ``max_iteration`` (default 80), and ``quality_report``.

The TPMS figure uses the STL exported by the explicit-block workflow. The cubic figure and hub close-up use the same final hex mesh. To repeat the mapping and TPMS infill after generating the adaptive Tet pair and fitted hex seed, run :download:`HexConformal_Step03_Mapping.json <examples/HexConformal_Step03_Mapping.json>`. To generate those inputs too, use the :download:`complete explicit-block example <examples/HexConformal_AdaptiveTet_ExplicitBlocks_AllSteps.json>`.

.. code-block:: json

   {
     "Proc_Mesh_MappingHexElem": {
       "inp_original_meshfile": ".//Test_results//crank_handle_polycube.inp",
       "inp_deformed_meshfile": ".//Test_results//crank_handle_adaptive_tet.inp",
       "inp_Hex_meshfile": ".//Test_results//crank_handle_explicit_polycube_fitted.med",
       "out_meshfile": ".//Test_results//crank_handle_hex_mesh.med",
       "method": "OptimizedPullback",
       "surface_tolerance": 1.5,
       "min_scaled_jacobian": 0.2,
       "quality_report": "./Test_results/hex_mapping_quality.json"
     }
   }

Generate the conformal lattice
==============================

Point a ``ConformalLattice`` definition to the final Hex8 mesh. The crank-handle example uses ``crank_handle_conformal.mld`` to map a Schwarz Primitive lattice into the hex domains. Use ``Add_Lattice`` with that definition and set the desired thickness. Use ``Export`` to write the lattice geometry. See :doc:`Conformal` for lattice unit and mesh options. The images use the same camera and mapped mesh. To reproduce the cubic variant, set the inner ``la_name`` in ``crank_handle_conformal.mld`` to ``Cubic`` and use a different export filename.

.. code-block:: json

   {
     "type": "ConformalLattice",
     "definition": {
       "meshfile": ".//Test_results//crank_handle_hex_mesh.med",
       "la_name": "SchwarzPrimitive",
       "ExportFEAMeshFile": "",
       "k": 0.0
     }
   }

.. figure:: ./pictures/Conformal_02_crank_handle_explicit_blocks_cubic.png
   :alt: Cubic strut lattice in the optimized crank-handle hex mesh.

   Cubic strut infill after optimized pullback.

.. figure:: ./pictures/Conformal_02_crank_handle_explicit_blocks_TPMS.png
   :alt: Schwarz Primitive TPMS lattice in the optimized crank-handle hex mesh.

   Schwarz Primitive TPMS infill from the same view.

Worked examples and quality checks
==================================

The following files are in ``Test_json/ConformalLattice/HexConformal``. Check ``JsonWorkDir`` to see whether relative paths resolve from the JSON directory or the Artisan data directory used to start the workflow.

.. list-table::
   :header-rows: 1
   :widths: 43 57

   * - Example file
     - What it demonstrates
   * - ``HexFitToCylinder.json``
     - Primitive hex seed fitted directly to the original surface.
   * - ``HexConformal_MultiBlock_LShape.json``
     - Explicit mapped blocks with shared interval counts.
   * - ``HexConformal_Cuboid_Automatic_LShape.json``
     - Automatic cuboid decomposition from a small Tet mesh.
   * - ``HexConformal_AdaptiveTet_CartesianFit_AllSteps.json``
     - Crank handle with Cartesian fitting in polycube space, pullback and infill.
   * - ``HexConformal_AdaptiveTet_MultiBlock_AllSteps.json``
     - Crank handle with automatic cuboid union and pullback.
   * - ``HexConformal_AdaptiveTet_ExplicitBlocks_AllSteps.json``
     - Crank handle with explicit cuboids, separate surface fitting, pullback and infill.
   * - ``JointImplant_SixBlock_STLTarget.json``
     - Six explicit cuboids and optimized pullback targeting the original design STL.

.. _recommendation:

Inspect the mesh before infill
------------------------------

1. After meshing, inspect interfaces, narrow passages, and openings in the hex seed. If the fitting step reports a component or Euler signature mismatch, check for missing holes, unintended bridges, or disconnected regions in the mesh and target.
2. After fitting, inspect the surface error and the minimum scaled Jacobian together. If cells distort near a curve, review the seed layout, local resolution, and surface tolerance. For polycube deformation, ``minimum_jacobian`` governs the Tet signed volume ratio. For hex fitting, ``min_scaled_jacobian`` measures Hex8 shape quality.
3. After pullback, check the mapped mesh again, especially at bends and narrow features. A seed that passes the polycube checks can still produce distorted cells after mapping.

.. figure:: ./pictures/Conformal_02_crank_handle_explicit_blocks_hub_quality.png
   :alt: Close-up of the crank-handle hub, coloured by the minimum sampled scaled Jacobian per hex.

   The same viewing direction at the hub. The minimum sampled scaled Jacobian over the full mesh increased from 0.081 to 0.310, and the maximum bidirectional sampled surface error fell from 1.973 to 1.500 model units against the destination tetrahedral mesh exterior.
