Meshing 01
**********

One way of creating lattice infill is mapping the given lattice unit, such strut, TPMS or geometry, into the infill domain as defined by mesh. User may refers to the :ref:`ConformalLattice` generation section for details. This section summarized the basic integrated mesher functions. All examples here you should be able to find under the folder :code:`Test_json\MeshLattice`, or otherwise specified locations. For the primitive shape mesh, such as sphere, user shall refer to the chapter :ref:`Primitive Design`.

================
Cartesian Mesher 
================

Artisan has an integrated Cartesian mesher, which can be used to generate an approximated conformal hex mesh. It's important to note that this mesher employs a projection method to align the boundary mesh nodes with the surface of the given geometry. As a result, the output in some cases may not be a true conformal hex mesh. Even if the boundary mesh is significantly distorted, users can still utilize the resulting mesh to create a lattice that adheres to the given boundary shape. For an example of generating hex-dominant elements on a geometry, users can refer to the file :code:`CartesianHexMesh\\GenCartesianHexMesh.json`.

.. code-block:: json 

    {"Setup":{  "Type" : "Geometry",
                "Geomfile": ".//sample-obj//telecope_tripode_base.stl",
                "Rot" : [0.0,0.0,0.0],
                "res":[0.1, 0.1, 0.1],
		        "Padding": 4,
                "onGPU": false,
                "memorylimit": 16106127360000000
                },
    "WorkFlow":{
          "1": {
               "Gen_BasicCartesianHexMesh":{
                 "num_elem": [40, 25, 25],
                 "x_range": [0.0, 60.0],
                 "y_range": [0.0, 27.0],
                 "z_range": [0.0, 26.0],
                 "ori":[-48.0,-20.0,0.0],
                 "Normal": [0.0,0.0,1.0],
                 "z_angle": 0.0,
                 "Meshfile": ".//Test_json//CartesianHexMesh//TripodeHexMesh.med",
                 "Geomfile": ".//sample-obj//telecope_tripode_base.stl",
                 "numPrjLayers": 1, 
                 "LayerDepth": 1.0, 
                 "numCoverNodes": -1
                }
               },
          "2": {
               "Add_Lattice":{
                    "la_name": ".//Test_json//CartesianHexMesh//Tripod_HexInfill.mld", 
		                "size": [1.0, 1.0, 1.0], "thk":0.2, 
 		                "Rot": [0.0, 0.0, 0.0], "Trans":[0.0, 0.0, 0.0], 
		                "Inv": false, "Fill": false, 
                    "Cube_Request": {}
                    }
               },
          "3": {
               "Export": {"outfile": ".//Test_results//Tripod_HexInfill.stl"}
               }
		   },
    "PostProcess":{"CombineMeshes": true,
                "RemovePartitionMeshFile": false,
                "RemoveIsolatedParts": true, 
                "ExportLazPts": true}
    }

The keywords :code:`Gen_BasicCartesianHexMesh` calls the function of producing the Cartesian mesh. Its parameters are very similar to block mesh generation. User may refer to the section :code:`Primitive Design` for details. Here only lists the additional parameters.

.. list-table:: 
   :widths: 30 70
   :header-rows: 1

   * - Parameter
     - Details
   * - :code:`Geomfile`
     - this parameter defines the targeting geometry, and it is a string defining the path to the file.
   * - :code:`numPrjLayers` 
     - an integer number defines the number of layer projections. If :code:`0`, no projection will be conducted. 
   * - :code:`LayerDepth`
     - the depth of each layer. if :code:`numPrjLayer` is :code:`1`, this parameter is disabled.
   * - :code:`numCoverNodes`
     - an integer number of nodes covered in the boundary layer. It shall be between :code:`1` to :code:`8`. Any elements will the number of node insider geometry less than this definition will be removed. If defines as :code:`-1`, the center point of the element will be used to checked whether the element is inside or outside of geometry. The element outside of geometry will be removed.   



In the JSON example above, the center of the hex element was used to determine whether the element should be removed. Users can experiment with different removal strategies to see how the parameter :code:`numCoverNodes` impacts the final results. In the following example, the parameter :code:`numPrjLayer` is set to :code:`0`. The resulting jig-saw shaped element cluster demonstrates how the Cartesian mesh approximates the outline of the geometry. While this projection method may not guarantee high-quality hex elements, it does produce a hex-dominant mesh that can be utilized for hex lattice infill.


Above example produce the following results. The tripod geometry is overlapped with the cubic lattice using the generated mesh. 

.. image:: ./pictures/Tripod_HexInfill.png

.. image:: ./pictures/Tripod_HexInfill_v02.png

.. image:: ./pictures/Tripod_HexInfill_v03.png

The mesh can be generated with varying mesh sizes while maintaining the same topological connections. The function :code:`Gen_BasicCartesianHexMesh_MultiSize` allows for the inclusion of spatial attractors to facilitate local mesh deformation. An illustrative example can be found in the file :code:`Box_Conformal_MultiSize/GenCartesianHexMesh_MultiSize.json`. In this example, a box-shaped region contains three local attractors, each generating a ball-shaped potential field that influences the local mesh size and deformation. The :code:`SchwarzPrimitive` lattice is then conformed to the generated mesh. For conformal lattice, user may refer to :ref:`ConformalLattice`.

.. code-block:: json

     {"Setup":{ "Type" : "Sample",
                "Sample": {"Domain" : [[-10.0,1010.0],[-10.0,1010.0],[-10.0,1010.0]], "Shape": "Box"},
                "Geomfile": "",
                "Rot" : [0.0,0.0,0.0],
                "res":[5.0, 5.0, 5.0],
                "Padding": 1,
                "onGPU": false,
                "memorylimit": 1073741824000
                },
     "WorkFlow":{
        "1": {
            "Gen_BasicCartesianHexMesh_MultiSize":{
                "num_elem": [10, 10, 10],
                "x_range": [0.0, 1000.0],
                "y_range": [0.0, 1000.0],
                "z_range": [0.0, 1000.0],
                "ori": [0.0, 0.0, 0.0],
                "Normal": [0.0,0.0,1.0],
                "z_angle": 0.0,
                "Meshfile": ".//Test_json//MeshLattice//Box_Conformal_MultiSize//BoxHexMesh.med",
                "Geomfile": ".//sample-obj//cube_1mm.stl",
                "numPrjLayers": 1,
                "LayerDepth": 1.0,
                "numCoverNodes": -1,
                "MultiSize":{
                    "Type":"Attractor", 
                    "Data":[[0, 0, 0, 500, 0.5], [1000, 1000, 1000, 1000, 0.5], [0, 1000, 1000, 350, 0.8]]
                    }
         }
        },
          "2": {"Add_Lattice":{
                    "la_name": ".//Test_json//MeshLattice//Box_Conformal_MultiSize//GenHexMesh.mld", 
                    "size": [110.0, 110.0, 110.0], "thk":10.0, 
                    "Rot":[0.0,0.0,0.0], "Trans":[0.0,0.0,0.0], "Inv": false, "Fill": false, 
                    "Cube_Request": {}
                    }
               },
          "3":{
              "Export": {"outfile": ".//Test_results/BoxHexMesh_MultiSize.stl"}
              }
		   },
     "PostProcess":{"CombineMeshes": true,
                "RemovePartitionMeshFile": false,
                "RemoveIsolatedParts": false, 
                "ExportLazPts": true}
     }

The results below shows the varied mesh size. The blue beams shows the boundary of cell unit. The parameter :code:`Type` only supports :code:`Āttractor` at this stage. Other types of mesh size variation will be added in future development. If there is no local attractor, or other variational types, set :code:`"MultiSize":{}`.


.. image:: ./pictures/Box_MultiSize.png

.. image:: ./pictures/Box_MultiSize_02.png

================================
Surface Mesher for Quad Elements 
================================

The surface mesher is a function based on the Cartesian mesher algorithm. It extracts the exterior element surfaces and projects the boundary nodes back onto the geometry's surface. Similar to the Cartesian mesher, the surface mesher produces an approximated all-quad or quad-dominant mesh, which can be used to generate the surface lattice. Please note that the mesher only supports closed surface bodies. Here is a simple example of producing a quad element dominant mesh on a ball. Users can find this example in the file :code:`SurfaceLattice\\Gen_BasicSurfQuadMesh.json`.

.. code-block:: json 

    {"Setup":{      "Type" : "Sample",
                "Sample": {"Domain" : [[-600.0, 600.0],[-600.0, 600.0],[-600.0, 600.0]], "Shape": "Box"},
                "Geomfile": "",
                "Rot" : [0.0,0.0,0.0],
                "res":[4.0, 4.0, 4.0],
                "Padding": 4,
                "onGPU": false,
                "memorylimit": 1073741824000
                },
    "WorkFlow":{
          "1": {
               "Gen_BasicQuadMesh":{
                 "num_elem": [20, 20, 20],
                 "x_range": [0.0, 20.0],
                 "y_range": [0.0, 20.0],
                 "z_range": [0.0, 20.0],
                 "ori":[-10.0,-10.0,-10.0],
                 "Normal": [0.0,0.0,1.0],
                 "z_angle": 0.0,
                 "Meshfile": ".//Test_json//SurfaceLattice//BallSurfQuadMesh.med",
                 "Geomfile": ".//sample-obj//Ball_Mesh.stl",
                 "isProjection": true,  
                 "numCoverNodes": 1,
		         "isSplitTris": false
                }
               },
          "2": {"Add_Lattice":{
                    "la_name": ".//Test_json//SurfaceLattice//BasicSurfQuadLattice.mld", 
                    "size": [15.0, 15.0, 15.0], "thk":7.0, "Rot":[0.0,0.0,0.0], "Trans":[0.0,0.0,0.0], "Inv": false, "Fill": false, 
                    "Cube_Request": {}
                    }
               },
          "3":{
              "Export": {"outfile": ".//Test_results//BasicSurfMeshLattice.stl"}
              }
          
		   },
    "PostProcess":{"CombineMeshes": true,
                "RemovePartitionMeshFile": false,
                "RemoveIsolatedParts": true, 
                "ExportLazPts": true}
    }

Very similar to the keywords :code:`Gen_BasicCartesianHexMesh`, the keywords :code:`Gen_BasicQuadMesh` requires to setup the parameter of projection (:code:`isProjection`) and number of covered nodes (:code:`numCoverNodes`), moreover, it also asks whether splits a quad element as two triangle elements (:code:`isSplitTris`). In this case, we do not want to split the quad element (:code:`"isSplitTris": false`). The result mesh is below.

.. image:: ./pictures/BasicQuadMesh.png

Or we could split the quad as two triangle by :code:`"isSplitTris": true`.

.. image:: ./pictures/BasicQuadMesh_Split.png

This function can certainly be applied to more complicated geometry. The provided example JSON can be located in the file named :code:`SurfaceLattice\Gen_BasicSurfQuadMesh.json`. This specific example illustrates the geometry of a crank handle, which is primarily composed of quadrilateral elements. It is important to note that while the majority of the elements in this mesh are quadrilaterals, some of these elements may exhibit significant distortion, resulting in shapes that closely resemble triangles. Despite this, the overall structure of the mesh predominantly consists of quadrilateral elements, making it a quad-dominant mesh. 

.. image:: ./pictures/crank_handle_quadmesh.png

.. image:: ./pictures/crank_handle_quadmesh_02.png

The :code:`Gen_SimpleQuadMesh` keyword offers an alternative approach for generating quadrilateral elements on a given mesh. The input mesh has to be a water tight closed mesh. The algorithm computes the cross-field of the input triangular mesh, which then guides the alignment of the quadrilateral elements. Users can refer to an example located at :code:`.//Test_json//SurfaceLattice//GenSimpleQuadMesh.json`. This example demonstrates how to fill the exterior surface of a given mesh with quadrilateral elements.

.. code-block:: json 

     {
          "Setup": {
              "Type": "Geometry",
              "Sample": {
                  "Domain": [[0.0, 1.0], [0.0, 1.0], [0.0, 1.0]],
                  "Shape": "Box"
              },
              "Geomfile": ".//sample-obj//shell_1_of_bdd_.stl",
              "Rot": [0.0, 0.0, 0.0],
              "res": [0.5, 0.5, 0.5],
              "Padding": 4,
              "onGPU": false,
              "memorylimit": 1073741824000
          },
          "WorkFlow": {
              "1": {
                  "Gen_SimpleQuadMesh": {
                      "inp_meshfile": ".//sample-obj//shell_1_of_bdd_.stl",
                      "out_meshfile": ".//Test_results//Simple_quad.obj",
                      "size": [5.0, 5.0, 5.0]
                  }
              },
              "2": {
                  "Add_Lattice": {
                      "la_name": ".//Test_json//SurfaceLattice//SimpleQuadMesh.mld",
                      "size": [5.0, 5.0, 5.0],
                      "Rot": [0.0, 0.0, 0.0],
                      "Trans": [0.0, 0.0, 0.0],
                      "Inv": false,
                      "Fill": false,
                      "Cube_Request": {},
                      "thk": 1.0
                  }
              },
              "10000": {
                  "Export": {
                      "outfile": ".//Test_results//SimpleQuadMesh.stl"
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

.. list-table:: 
   :widths: 30 70
   :header-rows: 1

   * - Parameter
     - Details
   * - :code:`inp_meshfile`
     - a string showing the path and file name of the input mesh.
   * - :code:`out_meshfile` 
     - a string showing the path and file name of the output mesh. 
   * - :code:`size`
     - a list contains three float numbers. The algorithm only takes the first and second elements, and the generated quadrilateral elements approximated the defined size.   
     


.. image:: ./pictures/SimpleGenQuadElem_01.png

.. image:: ./pictures/SimpleGenQuadElem_02.png


===============
Voronoi Polygon
===============

A Voronoi diagram, also known as a Voronoi tessellation or Voronoi decomposition, is a geometric structure that partitions a space into regions based on the proximity to a set of given points. In a Voronoi diagram, each point in the set is associated with a unique region that consists of all locations in the space that are closer to that point than any other point. It is named after the Russian mathematician Georgy Voronoi, who first introduced the idea. Voronoi polygons have various applications, such as in computer graphics, spatial analysis, geographical information systems, and computational biology. They provide a way to partition space based on proximity and are useful in solving proximity-based problems and analyzing spatial patterns. In additive manufacturing, this structure is often used on the components which suppose to bear loading with cushioning effect. 

Setup the generation of the Voronoi polygons on the given geometry is similar to the tet mesher. Below shows the piece of setup JSON (the file :code:`GenVorMesh.json`).

.. code-block:: json

    {"Setup":{  "Type" : "Geometry",
                "Geomfile": ".//sample-obj//Ball_Mesh.STL",
                "Rot" : [0.0,0.0,0.0],
                "res":[5.0,5.0,5.0],
		        "Padding": 4,
                "onGPU": false,
                "memorylimit": 16106127360
                },
     "WorkFlow":{
          "1": {"Gen_VoronoiPolyMesh":{
                    "Geomfile": ".//sample-obj//Ball_Mesh.STL", 
		            "size": [100.0,100.0,100.0],
		            "Meshfile": ".//sample-obj//Ball_VorMesh.med",
		            "remove_tol": 5.0,
                    "boundary_mode": "clip",
                    "preserve_feature_edges": false,
                    "feature_angle_range_deg": [45.0, 180.0],
                    "feature_snap_distance": null
                    }
               },
          "2": {"Add_Lattice":{
                    "la_name": ".//Test_json//MeshLattice//GenVorMesh.mld", 
                    "size": [150.0,150.0,150.0], "thk":10.0, "Rot":[0.0,0.0,0.0], "Trans":[0.0,0.0,0.0], "Inv": false, "Fill": false, 
                    "Cube_Request": {}
                    }
               },
          "3":{
              "Export": {"outfile": ".//Test_results/BallBasicVoriMesh_Lattice.stl"}
              }
		   },
     "PostProcess":{
                "CombineMeshes": true,
                "RemovePartitionMeshFile": false,
                "RemoveIsolatedParts": true, 
                "ExportLazPts": true
                }
    }

The parameter setup is very similar to the keyword :code:`Gen_TetBasicMesh`. The following boundary and feature-edge parameters are supported by both :code:`Gen_VoronoiPolyMesh` and :code:`Gen_VoronoiPolyMesh_HexSplit`.

.. list-table::
   :widths: 30 70
   :header-rows: 1

   * - Parameter
     - Details
   * - :code:`boundary_mode`
     - A string, either :code:`"clip"` (default) or :code:`"project"`. Clipping cuts struts at the input surface and retains the portions inside the geometry, including separate portions where a strut crosses a hole or concavity. Projection uses the previous endpoint-removal and surface-projection approach. Use a closed, watertight triangle surface as input.
   * - :code:`remove_tol`
     - A non-negative distance in model units, default :code:`0.0`. Only used when :code:`boundary_mode` is :code:`"project"`: a strut is removed if either endpoint lies farther than this distance outside the geometry; surviving outside endpoints are projected onto the surface. This parameter has no effect in :code:`"clip"` mode.
   * - :code:`preserve_feature_edges`
     - A Boolean, default :code:`false`. Set to :code:`true` to add selected sharp edges of the input triangle surface to the output line mesh and join nearby surface nodes to these edges. The following two parameters apply only when this option is enabled.
   * - :code:`feature_angle_range_deg`
     - A list :code:`[minimum, maximum]` in degrees, default :code:`[45.0, 180.0]`, with :code:`0 <= minimum <= maximum <= 180`. Selects edges by the angle between adjacent triangle normals, including both limits. Coplanar triangulation edges are excluded. For example, :code:`[80.0, 100.0]` selects creases near 90 degrees. This is the change in surface-normal direction, rather than the interior solid angle.
   * - :code:`feature_snap_distance`
     - A non-negative distance in model units, or :code:`null` (default), which uses :code:`0.2 * min(size)`. Surface nodes within this distance of a selected feature edge may be moved onto it, and the edge is split at the shared junction. Moves that collapse an incident strut or take it outside the geometry are rejected. A value of :code:`0.0` allows only connections already coincident within numerical tolerance; the selected feature edges are still added.

The results are shown below.

.. image:: ./pictures/VoriMeshBall.png

And the cross-section view shows how the mesher generates the element layer by layer. 

.. image:: ./pictures/VoriMeshBall_CrossSection.png

We can certainly apply this to a more complex geometry. The example below (:code:`GenVorMesh_crank_handle.json`) shows the generation of the Voronoi polygons on a real world component. 

.. code-block:: json

    {"Setup":{  "Type" : "Geometry",
                "Geomfile": ".//sample-obj//crank_handle.stl",
                "Rot" : [0.0,0.0,0.0],
                "res":[0.25,0.25,0.25],
		      "Padding": 4,
                "onGPU": false,
                "memorylimit": 16106127360000000
                },
     "WorkFlow":{
          "1": {"Gen_VoronoiPolyMesh":{
                    "Geomfile": ".//sample-obj//crank_handle.stl", 
		            "size": [3.0,3.0,3.0],
		            "Meshfile": ".//sample-obj//crank_handle.med",
		            "remove_tol": 0.6,
                    "boundary_mode": "clip",
                    "preserve_feature_edges": true,
                    "feature_angle_range_deg": [45.0, 180.0],
                    "feature_snap_distance": null
                    }
               },
           "2": {"Add_Lattice":{
                    "la_name": ".//Test_json//MeshLattice//GenVorMesh_crank_handle.mld", 
                    "size": [3.5,3.5,3.5], "thk":0.5, "Rot":[0.0,0.0,0.0], "Trans":[0.0,0.0,0.0], "Inv": false, "Fill": false, 
                    "Cube_Request": {}
                    }
               },
           "3":{
                "Export": {"outfile": ".//Test_results/crank_handle_VoriMesh_Lattice.stl"}
              }
		    },
     "PostProcess":{"CombineMeshes": true,
                "RemovePartitionMeshFile": false,
                "RemoveIsolatedParts": true, 
                "ExportLazPts": true}
    }

And the mesh lattice defintion (:code:`GenVorMesh_crank_handle.mld`) is:

.. code-block:: json

    {
        "type": "MeshLattice",
        "definition": {
            "meshfile": ".//sample-obj//crank_handle.med"
        }
    }

The result is shown below. This image illustrates the original mesh without feature-edge preservation. The example above now enables :code:`preserve_feature_edges` to include selected sharp edges of the component in the output line mesh.

.. image:: ./pictures/crank_handle_vori_mesh.png

Similar to the tetrahedron mesher, Artisan also features a Voronoi mesher that utilizes the vertices of the Cartesian mesh. The example file :code:`GenVorMesh_HexSplit.json` includes the keyword :code:`Gen_VoronoiPolyMesh_HexSplit`, which generates a partial Voronoi mesh using the vertices of the Cartesian mesh. The boundary and feature-edge parameters listed above also apply to this keyword.

.. image:: ./pictures/VoriBasic_HexSplit.png

==============
Surface Remesh
==============

The keyword :code:`Gen_SurfaceReMesh` utilizes the MMG surface remesher to regenerate the triangles of an existing surface mesh. User may load a geometry or a mesh from the mesh container, and export the resultant mesh to a file or store it in the mesh container. The remeshing process works directly on the surface triangles and does not require a field grid. User may find the example of Engine bracket remeshing at :code:`Remesh\\EngineBracket_Infill_LR.json`.

.. code-block:: json

     {"Setup":{ "Type" : "Geometry",
                "Geomfile": ".//sample-obj/EngineBracket.stl",
                "Rot" : [0.0,0.0,0.0],
                "res":[0.4,0.4,0.4],
		      "Padding": 1,
                "onGPU": false,
                "memorylimit": 16106127360
                },
     "WorkFlow":{
        "1": {"Gen_SurfaceReMesh":{
              "mesh_file":".//sample-obj//EngineBracket.stl",
              "export_mesh": ".//Test_json//MeshLattice//Remesh//EngineBracket_Remesh.stl",
              "hsiz": 3.0,
              "hmin": 1.0,
              "hmax": 0.0,
              "hausd": 0.01,
              "hgrad": 1.3,
              "angle": 45.0,
              "detect_sharp_edges": true,
              "optimize_only": false,
              "verbose": -1}
             },

        "2": {"Add_Lattice":{
                "la_name": ".//Test_json//MeshLattice//Remesh//EngineBracket.mld", 
                "size": [3.5, 3.5, 3.5], "thk":0.5, "Rot":[0.0,0.0,0.0], "Trans":[0.0,0.0,0.0], "Inv": false, "Fill": false, 
                "Cube_Request": {}
                }
           },
        "3":{
          "Export": {"outfile": ".//Test_results/EngineBracket_Remesh_MeshLattice.stl"}
          }

           },
     "PostProcess":{"CombineMeshes": true,
                "RemovePartitionMeshFile": false,
                "RemoveIsolatedParts": true, 
                "ExportLazPts": false}
     }

The keyword :code:`Gen_SurfaceReMesh` has the following parameters definitions.

.. list-table:: 
   :widths: 30 70
   :header-rows: 1

   * - Parameter
     - Details
   * - :code:`mesh_file`
     - the input triangular surface mesh file or mesh ID in the mesh container; if :code:`"mesh_file":""`, it will take the :code:`Geomfile` in the setup section;
   * - :code:`export_mesh`
     - the resultant mesh file or mesh ID in the mesh container;
   * - :code:`hsiz`
     - the constant target edge size; :code:`0.0` disables the constant size prescription;
   * - :code:`hmin`
     - the minimum target edge size; :code:`0.0` allows MMG to choose it automatically;
   * - :code:`hmax`
     - the maximum target edge size; :code:`0.0` allows MMG to choose it automatically; a positive value shall not be smaller than :code:`hmin`;
   * - :code:`hausd`
     - the positive tolerance for approximating the surface geometry; a smaller value provides a closer approximation and usually generates more triangles; the default is :code:`0.01`;
   * - :code:`hgrad`
     - the gradation of mesh size; values closer to :code:`1.0` give smoother size transitions, while larger values allow faster changes; the value shall be greater than :code:`1.0`, or :code:`-1.0` to disable gradation; the default is :code:`1.3`;
   * - :code:`angle`
     - the angle threshold for detecting sharp edges, in degrees from :code:`0.0` to :code:`180.0`; a smaller value generally detects more sharp edges; the default is :code:`45.0`;
   * - :code:`detect_sharp_edges`
     - enable automatic detection of sharp edges and corners; the default is :code:`true`;
   * - :code:`optimize_only`
     - improve mesh quality while keeping the initial mesh size distribution; omit :code:`hsiz`, :code:`hmin`, :code:`hmax` and the legacy size parameters in this mode; the default is :code:`false`;
   * - :code:`verbose`
     - the level of MMG diagnostic output, from :code:`-1` for quiet output to :code:`10` for detailed output; the default is :code:`-1`;
   * - :code:`size`
     - the legacy size parameter, accepted as a scalar or three lengths; the maximum value supplies :code:`hsiz`, unless :code:`hsiz` is provided explicitly;
   * - :code:`ShortEdgeThreshold`
     - the legacy parameter that now supplies :code:`hmin`, unless :code:`hmin` is provided explicitly; it no longer merges nearby vertices.

The parameters :code:`hsiz`, :code:`hmin`, :code:`hmax` and :code:`hausd` use the same units as the input mesh coordinates. In this example, the target edge size is :code:`3.0` and the minimum target size is :code:`1.0`. The sizing parameters prescribe target sizes; curved regions and sharp features may require smaller elements.

.. image:: ./pictures/EngineBracket_SurfaceRemsh.png

Please note, the function supports open and closed triangular surface meshes with consistently oriented, nondegenerate triangles. The surface geometry is reconstructed from the input mesh, rather than projected onto the original implicit field. The remeshing process may change the number and indices of vertices and triangles; associated data fields are not transferred.

====================
Stacked Layer Mesher
====================

The stacked-layer mesher offers a simple way to generate a conformal mesh around a geometry’s exterior surface by adding successive layers of hexahedral elements in the normal direction. The example :code:`.\\Test_json\\StackedLayerLattice\\GenStackedLayerLattice.json`` demonstrates a simple workflow that combines the quad surface mesher with the stacked-layer mesher to generate a hexahedral mesh on the exterior surface.

.. code-block:: json 

  {
    "Setup": {
        "Type": "Geometry",
        "Sample": {
            "Domain": [
                [
                    0.0,
                    1.0
                ],
                [
                    0.0,
                    1.0
                ],
                [
                    0.0,
                    1.0
                ]
            ],
            "Shape": "Box"
        },
        "Geomfile": ".//sample-obj//shell_1_of_bdd_.stl",
        "Rot": [
            0.0,
            0.0,
            0.0
        ],
        "res": [
            0.5,
            0.5,
            0.5
        ],
        "Padding": 10,
        "onGPU": false,
        "memorylimit": 1073741824000
    },
    "WorkFlow": {
        "1": {
            "Gen_SimpleQuadMesh": {
                "inp_meshfile": ".//sample-obj//shell_1_of_bdd_.stl",
                "out_meshfile": "simple_quad",
                "size": [
                    5.0,
                    5.0,
                    5.0
                ]
            }
        },
        "2":{
            "Gen_StackedLayerMesh":{
                "inp_meshfile":"simple_quad", 
                "inp_geommeshfile": ".//sample-obj//shell_1_of_bdd_.stl", 
                "out_meshfile": "stacked_layer_mesh",
                "num_layers":1, 
                "layer_thk": 6.0, 
                "projection_direction": 1,
                "projection_diff_calc_step": [0.0, 0.0, 0.0]
            }
        },
        "3": {
            "Add_Lattice": {
                "la_name": ".//Test_json//StackedLayerLattice//StackedLayerMesh.mld",
                "size": [
                    7.0,
                    7.0,
                    7.0
                ],
                "Rot": [
                    0.0,
                    0.0,
                    0.0
                ],
                "Trans": [
                    0.0,
                    0.0,
                    0.0
                ],
                "Inv": false,
                "Fill": false,
                "Cube_Request": {},
                "thk": 1.0
            }
        },
        "10000": {
            "Export": {
                "outfile": ".//Test_results//SimpleStackedLayerMesh.stl"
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

In above workflow, the keyword :code:`Gen_StackedLayerMesh` generates a single layer of hex mesh using the surface quad mesh generated by :code:`Gen_SimpleQuadMesh`. This layer of hex mesh naturally conforms the shape of the given geometry. The parameters of :code:`Gen_StackedLayerMesh` are explained below.

.. list-table::
   :widths: 30 70
   :header-rows: 1

   * - Parameter
     - Details
   * - :code:`inp_meshfile`
     - input surface quad mesh file, or mesh id. 
   * - :code:`inp_geommeshfile`
     - the geometry file or mesh id for generating conformal stacked layer mesh.
   * - :code:`out_meshfile`
     - the resultant mesh id, or a string file path. 
   * - :code:`num_layers`
     - the number of stacked layers.
   * - :code:`projection_direction`
     - A negative value indicates projection inward, and a positive value indicates projection outward.
   * - :code:`projection_diff_calc_step`
     - a list of 3 elements. Algorithm uses this array to calculate the projection gradient. If the list contains a zero, the global resolution array is used to calculate the projection gradient.

The resultant mesh lattice are presented below. Same as other mesh, uSer may use this mesh to fill with other type of lattice as well. 

.. image:: ./pictures/StackedLayerMesh_01.png

.. image:: ./pictures/StackedLayerMesh_02.png

=============
Contour Lines
=============

Artisan can generate contour lines for any given geometry. These lines can be exported as a line mesh, allowing users to generate reinforcement patterns on a model's exterior or develop custom slicing algorithms for 3D printing. An example of this process can be found in :code:`.//Test_json//ContourLines//Test_BingDunDun.json`

.. code-block:: json 

    {
      "Setup": {
          "Type": "Geometry",
          "Sample": {
              "Domain": [
                  [0.0, 0.0],
                  [0.0, 0.0],
                  [0.0, 0.0]
              ],
              "Shape": "Box"
          },
          "Geomfile": ".//sample-obj//shell_1_of_bdd_.stl",
          "Rot": [0.0, 0.0, 0.0],
          "res": [1.0, 1.0, 1.0],
          "Padding": 1,
          "onGPU": false,
          "JsonWorkDir": false,
          "memorylimit": 161061273000
      },
      "WorkFlow": {
          "1": {
              "Add_Geometry":{
                     "Name": ".//sample-obj//shell_1_of_bdd_.stl",
                     "k_factor": 0.0,
                     "push2GeomField": false,
                     "Paras": {
                         "Scale": [1.0, 1.0, 1.0],
                         "Trans": [0.0, 0.0, 0.0],
                         "Rot": [0, 0, 0]
                        }
                    }
          },
          "2": {
              "Gen_Z_ContourLines":{
                  "res": [1.2, 1.2, 1.2],
                  "PlaneHeights": [0, 20, 50, 100, 165, 178],
                  "out_meshfile": ".//Test_results//contourlines_BingDunDun.contour"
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

This JSON file generates contour lines at heights of 0, 20, 50, 100, 165, and 178. The system first reads the geometry into the lattice field, then utilizes the :code:`Gen_Z_ContourLines` keyword to produce the lines at the specified elevations. :code:`Gen_Z_ContourLines` generates the contour lines along Z direction. The parameters for the Gen_Z_ContourLines keyword are defined below:

.. list-table::
   :widths: 30 70
   :header-rows: 1

   * - Parameter
     - Details
   * - :code:`res`
     - a list of three float numbers represnets the mesh resolution in X, Y and Z direction. 
   * - :code:`PlaneHeights`
     - a list of float numbers defines the slicing height for generating the contours. 
   * - :code:`out_meshfile`
     - the resultant mesh file. It has two exported formats, the mesh format, e.g. :code:`vtk` or `.inp` files, and the contour lines format with :code:`.contour` file. The contour file is a JSON file containing all sliceing polygons at the defined heights. Each polygon will have a list of vertices and two neighbouring vertices reprsenets the a connecting line. 

Below shows the comparsion between the original model and contour lines. 

.. image:: ./pictures/ContourLines.png

.. image:: ./pictures/ContourLines_01.png

