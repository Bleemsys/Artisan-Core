Mesh Process
************

A mesh is a discrete approximation of a given shape, consisting of vertices, edges, and faces that define its structure. In Artisan, meshes serve as the foundation for constructing conformal lattice infill, enabling intricate and efficient design configurations. Users can leverage these meshes for a variety of design purposes. Artisan continually enhances its mesh processing capabilities, introducing new functions and tools to expand the possibilities for design.

=============================
Extract External Surface Mesh 
=============================

User may extract the surface mesh (either Quad or Triangle) from the volumetric mesh. The extracted mesh can be used, for instance, as conformal mesh for external reinforcement bars and patterns. Below shows the keyword :code:`Proc_Mesh_ExtractSurf` to extract the surface mesh from user given mesh, user many find this example under the folder :code:`.//Test_json//MeshLattice//ExtractMeshSurf//ExtractMeshSurf.json`.

.. code-block:: json

    {
        "Setup": {
            "Type": "Sample",
            "Sample": {
                "Domain": [[-10.0, 10.0], [-10.0, 10.0], [-10.0, 10.0]],
                "Shape": "Box"
            },
            "Geomfile": "",
            "Rot": [0.0, 0.0, 0.0],
            "res": [0.1, 0.1, 0.1],
            "Padding": 1,
            "onGPU": false,
            "memorylimit": 1073741824000
        },
        "WorkFlow": {
            "1": {
                "Gen_CylindricalMesh": {
                    "num_elem": [3, 10, 3],
                    "r_range": [2.0, 8.0],
                    "phi_range": [0.0, 1.0],
                    "ori": [0.0, 0.0, -2.0],
                    "Height": 10.0,
                    "Normal": [0.0, 0.0, 1.0],
                    "Mesh_file": ".//Test_json//MeshLattice//ExtractMeshSurf//CylindricalMesh.med"
                }
            },
            "2": {
                "Proc_Mesh_ExtractSurf": {
                    "Elem_Type": "Hex",
                    "inp_meshfile": ".//Test_json//MeshLattice//ExtractMeshSurf//CylindricalMesh.med",
                    "out_meshfile": ".//Test_json//MeshLattice//ExtractMeshSurf//CylindricalMeshSurf.med",
                    "isSplitTris": true
                }
            },
            "3": {
                "Add_Lattice": {
                    "la_name": ".//Test_json//MeshLattice//ExtractMeshSurf//GenCylindricalSurfMesh.mld",
                    "size": [3.0, 3.0, 3.0],
                    "thk": 0.25,
                    "Rot": [0.0, 0.0, 0.0],
                    "Trans": [0.0, 0.0, 0.0],
                    "Inv": false,
                    "Fill": false,
                    "Cube_Request": {}
                }
            },
            "9999": {
                "Export": {
                    "outfile": ".//Test_results/CylindricalMesh_ConformalLattice.stl"
                }
            }
        },
        "PostProcess": {
            "CombineMeshes": true,
            "RemovePartitionMeshFile": false,
            "RemoveIsolatedParts": true,
            "ExportLazPts": true
        }
    }

The workflow item :code:`2` is the keyword :code:`Proc_Mesh_ExtractSurf`, and only takes the following 4 parameters:

.. list-table:: 
   :widths: 30 70
   :header-rows: 1

   * - Parameter
     - Details
   * - :code:`Elem_Type`
     - supports :code:`Hex` and :code:`Tet`, former extracts the surface elements from the hex elements, latter extracts the surface triangles from the tet elements;
   * - :code:`inp_meshfile` 
     - file path to the input mesh file, currently supports Abaqus inp file and salome med file. 
   * - :code:`out_meshfile`
     - file path for the export mesh file, currently supports Abaqus inp file and salome med file.
   * - :code:`isSplitTris`
     - a boolean type parameter, if :code:`true`, the quad elements (surface mesh of hex element) will be split to 2 triangles. 

Above JSON produce the following result. 

.. image:: ./pictures/Extract_SurfMesh_Tris.png 

And in the example :code:`ExtractSurfMesh_Sphere.json`, the JSON workflow produce a partial spherical mesh, and then extract the all quad surface elements. 

.. image:: ./pictures/Extract_SurfMesh_Quad.png

and the triangle surface mesh (example: :code:`ExtractMeshSurf_EngineBracket.json`) 

.. image:: ./pictures/Extract_SurfMesh_ExtractTris.png 


===========
Octree Mesh
===========

:code:`Proc_Mesh_Octree` refines an existing eight-node hexahedral mesh. Use
:code:`Geom` to refine near a surface, or :code:`Field` to refine by target edge
length while retaining the input volume.

.. list-table::
   :widths: 29 71
   :header-rows: 1

   * - Parameter
     - Description
   * - :code:`Type`
     - :code:`Geom` selects cells by their centre's distance from the surface.
       :code:`Field` splits a cell when its longest edge exceeds the minimum
       target size sampled over its bounding box.
   * - :code:`inp_meshfile`
     - Input HEX8 mesh file (for example, :code:`.inp` or :code:`.med`) or an
       existing mesh ID such as :code:`BackgroundHex`.
   * - :code:`out_meshfile`
     - Refined mesh file path (for example, :code:`Refined.inp`) or an
       extensionless ID for use in later workflow steps.
   * - :code:`Fieldfile`
     - For :code:`Geom`, a closed surface mesh file (for example, STL). An empty
       string uses :code:`Setup.Geomfile`. For :code:`Field`, the ID of a scalar
       grid field defined or loaded earlier in the workflow. The field must cover
       the full input mesh and contain positive edge lengths in model units.
   * - :code:`num_refinements`
     - Maximum subdivision depth in :code:`Field` mode, or number of distance-band
       passes in :code:`Geom` mode. Each split creates eight children.
       :code:`0` performs no subdivision.
   * - :code:`refine_stepsize`
     - Required for :code:`Geom`. The surface-distance band grows by this amount
       per pass, starting at one step.
   * - :code:`numCoverNodes`
     - Required for :code:`Geom`. Sets the retention test after refinement.
       :code:`0` keeps all cells, :code:`-1` tests the cell centre, and
       :code:`1` to :code:`8` specify the minimum number of nodes inside or on the surface.
   * - :code:`transition_method`
     - :code:`Simple` (default, also accepts :code:`Legacy`) splits selected
       cells directly and can leave hanging nodes. :code:`Dual` builds a
       conforming all-hex mesh across the grid. :code:`LocalDual` builds
       conforming transitions while retaining the original coarse cells where
       possible. Both dual methods require a complete, uniformly spaced,
       axis-aligned Cartesian hex grid.

The :download:`Octree_SizeField_Example.json <examples/Octree_SizeField_Example.json>`
workflow creates a :code:`6 × 6 × 6` mesh with unit-length edges.
:code:`Define_ScalarField_CombineGeometry` sets a target edge length of
:code:`0.5` inside a central box of width :code:`1.4` and :code:`10.0` elsewhere.
All three runs use one refinement level and export a separate :code:`.inp` for each transition method.

.. figure:: ./pictures/Octreemesh_01.png
   :alt: Three octree mesh cross-sections comparing Simple, Dual and LocalDual with the same central fine region.

   Cross-sections at z = 3.125. The dashed box marks the fine size-field region.
   For this example, LocalDual preserves 152 of the original coarse cells.

.. figure:: ./pictures/Octreemesh_02.png
   :alt: Cutaway of the Schwarz Primitive lattice generated from the LocalDual mesh, showing fine cells in the centre.

   A central slab of the Schwarz Primitive lattice exported from the LocalDual mesh.

=================
Skin Regeneration
=================

The skin cover on the periodic lattice is a common design for protecting the infill and showing a smooth finish of the lattice design. Artisan provides a mesh process function that impresses the interior boundary nodes of lattice on the skin and regenerate the skin cover mesh. The mesh can be used for further design, or the finite element meshing for CAE analysis. User can find the example below at :code:`.\\Test_json\\\GenSkin\\Crankhandle_MeshTrim_TPMS.json`. 

.. code-block:: json

    {
        "Setup": {
            "Type": "Geometry",
            "Sample": {
                "Domain": [[0.0, 1.0], [0.0, 1.0], [0.0, 1.0]],
                "Shape": "Box"
            },
            "Geomfile": ".//sample-obj//crank_handle.stl",
            "Rot": [0.0, 0.0, 0.0],
            "res": [0.2, 0.2, 0.2],
            "Padding": 4,
            "onGPU": false,
            "memorylimit": 1073741824000
        },
        "WorkFlow": {
            "1": {
                "Gen_BoxMesh": {
                    "Normal": [0.0, 0.0, 1.0],
                    "z_angle": 0.0,
                    "ori": [-11.0, -11.0, -80.0],
                    "x_range": [0.0, 25.0],
                    "y_range": [0.0, 76.0],
                    "z_range": [0.0, 79.0],
                    "Mesh_file": ".//Test_json//MeshLattice//GenSkin//BaseMesh.med",
                    "num_elem": [8, 20, 20]
                }
            },
            "2": {
                "Gen_ConformalLatticeMesh": {
                    "definition_file": ".//Test_json//MeshLattice//GenSkin//ConformalLattice.mld",
                    "out_meshfile": ".//Test_json//MeshLattice//GenSkin//BaseMeshConformal.med",
                    "size": [2.0, 2.0, 2.0]
                }
            },
            "3": {
                "Proc_Mesh_Trim": {
                    "inp_meshfile": ".//Test_json//MeshLattice//GenSkin//BaseMeshConformal.med",
                    "Geomfile": "",
                    "num_beam_refinement": 2,
                    "remove_short_beams": true,
                    "elem_type": "Triangle",
                    "out_meshfile": ".//Test_json//MeshLattice//GenSkin//TrimMesh.stl",
                    "tol": 0.001
                }
            },
            "4": {
                "Proc_Mesh_GenSkin": {
                    "Geomfile": "",
                    "lattice_meshfile": ".//Test_json//MeshLattice//GenSkin//TrimMesh.stl",
                    "out_meshfile": ".//Test_json//MeshLattice//GenSkin//TrimMesh_wSkin.stl",
                    "tol": 0.0025,
                    "long_edge_tol": 5.0,
                    "faces_angles": [0.0, 1.58]
                }
            }
        },
        "PostProcess": {
            "CombineMeshes": true,
            "RemovePartitionMeshFile": false,
            "RemoveIsolatedParts": true,
            "ExportLazPts": false
        }
    }

The keyword :code:`Proc_Mesh_GenSkin` takes the lattice infill and original skin mesh as inputs and regenerates the skin mesh. 

.. list-table:: 
   :widths: 30 70
   :header-rows: 1

   * - Parameter
     - Details
   * - :code:`Geomfile`
     - The skin mesh inputs file, if empty, Artisan will take the Geomfile in setup.
   * - :code:`lattice_meshfile` 
     - The lattice infill mesh, ideally this shall be the mid-surface lattice file or the beam mesh file. 
   * - :code:`tol`
     - The tolerance of identifying the boundary nodes on the mesh of :code:`lattice_meshfile`` .
   * - :code:`long_edge_tol`
     - The tolerance of identifying the long edges in the skin mesh, and if longer, Artisan will divide the long edge by inserting the nodes. 
   * - :code:`faces_angles`
     - The selection criteria of the mesh edge using the neighboring face angle. This can be used to identify and select the sharpe edges of the outter geometry.

Above JSON produce the following mesh for the skin cover. One need notice that there are nodes positioned on the boundary where inner lattice met the skin cover. 

.. image:: ./pictures/GenSkin.png

The details is shown below, the nodes inserted on the lines where lattice met the skin. 

.. image:: ./pictures/GenSkin_02.png 

This keyword can also be applied on the strut lattice. User may find the example at :code:`.\\Test_json\\MeshLattice\\GenSkin\\Crankhandle_MeshTrim_Beam.json`. In the example, the geometry mesh were impressed using the strut lattice infill, and the resultant mesh were then used as skin to cover the inner lattice, as shown in the picture below. 

.. image:: ./pictures/GenSkinBeam_01.png

The cross-sectional view is shown below.

.. image:: ./pictures/GenSkinBeam_02.png

.. image:: ./pictures/GenSkinBeam_03.png

=========================
Field Driven Modification
=========================

The mesh can be modified using the field data. The keyword :code:`Proc_Mesh_FieldDrivenMesh` provides a general access of the field driven modification of the mesh. 

.. list-table:: 
   :widths: 30 70
   :header-rows: 1

   * - Parameter
     - Details
   * - :code:`inp_meshfile`
     - The input mesh file.
   * - :code:`out_meshfile` 
     - The export mesh file. 
   * - :code:`MultiSize`
     - The setup of this parameter shall be refer to the keyword :code:`Gen_BasicCartesianHexMesh_MultiSize` that shares the exact same setup and details.

User can find the example at :code:`\\Test_json\\MeshLattice\\FieldDrivenMesh\\FieldDrivenMesh_Attractor.json` which generates exact same results as the example demonstrated for the keyword :code:`Gen_BasicCartesianHexMesh_MultiSize`.

===================
PolyCube Generation
===================

Polycube generation keywords were primarily designed to assist with hex element meshing. Users may also utilize the resulting mesh to further create conformal lattice structures. Detailed explanations of polycube generation keywords are provided in the conformal lattice section. 

