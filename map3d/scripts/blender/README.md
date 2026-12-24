# Brahmins Cafe production source

Built in Blender 5.2 on 21 October 2026 using the repository's VIGA Blender job runner. Computer Use initialization failed twice (`failed to write kernel assets`, OS error 3), so no desktop automation was performed.

## Source and placement

- Supplied reference: `E:/npcassets/background/brahmins_cafe.png`.
- User-confirmed pin: **12.91836, 77.55911**.
- Candidate footprint: `building_347139637`, from map publication `717314827d04e4b5`.
- The pin is close to its western edge. Association is inferred, not a surveyed building identification. The model faces that western edge; its horizontal dimensions adapt to the existing projected footprint using `geo.ts`.
- Visible source features modeled: cream panels, terracotta piers, smoky ribbon glazing, projecting balcony/rails, dark corner signage, recessed shop bays, counter, parapet.
- Estimated: dimensions, rear elevation, exact materials, sign typography, interior details. Kannada lettering, emblem, overhead wires, weathering, adjacent trees and parked vehicles remain to be authored. This is a first pass, not an exact reconstruction.

## Outputs

- `brahmins-cafe.py`: reproducible authoring recipe.
- `brahmins-cafe.blend`: editable material-group meshes.
- `../../public/models/padmanabhanagar/brahmins-cafe.glb`: runtime asset.
- `brahmins-cafe-preview.png`: Blender studio render.
- `cafe-validation.json`: parsed GLB bounds, mesh/triangle/byte budgets.

From the repo root:

```powershell
node map3d/scripts/blender/build-cafe.mjs
& 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe' --background map3d/scripts/blender/brahmins-cafe.blend --python map3d/scripts/blender/render-cafe.py
node map3d/scripts/test-cafe-asset.mjs
```

Runtime implementation: `AuthoredBuilding.tsx` renders one replacement per owning tile and falls back to the original merged footprint while loading or after a load error. The generic building is excluded from both near and distant rendering. `loadMap.ts` applies the new height to runtime collision data without rewriting the source publication. Existing collision remains a solid building box; no café interior is claimed.

Height is scaled with projected frontage width to preserve authored proportions in the geographically compressed game. The collision height uses the same calculation. Preview at `/?review=cafe`; `node scripts/verify-cafe.mjs` captures it.
