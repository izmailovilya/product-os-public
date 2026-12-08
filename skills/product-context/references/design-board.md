# Save an existing screen to the Design board

Use this workflow when the owner asks to add a screen, its states or its components to the product library. Work in the selected product workspace.

1. Open the requested screen in the product or inspect the supplied captures and implementation. For each observed state record what triggers it, what the person sees, which action they can take and its visible result. In a still image only appearance is observable. Mark unverified behavior as unknown. Preserve original screenshots with `product-os import` and use its returned path. For inspected code, save a short note in `reports/` with the repository, revision or working-tree date, path and relevant lines. Use a specific source for each claim.
2. Read the current product ID and revision in `research-graph.json`. Follow its `data.productElementCatalogArtifactId` to the matching artifact and manifest. Reuse existing category and element IDs. If a registered manifest is missing, unreadable or belongs to another product, resolve that before replacing anything.
3. Merge only the inspected records into a copy of the manifest. Preserve other records, states, sources and links. Use `role: "screen"`, `format: "screen-flow"` and one step per alternative state of the same screen. Give each reusable control its own `role: "component"` entry and link the two entries in both directions with `relatedIds`. Use `implemented` for inspected running or implemented behavior, `selected` for a sourced owner decision, and `proposed` for a design proposal. Keep competitor examples in References.
4. Save a changed manifest to a **new** JSON path under `reports/` (for example, a filename containing its content hash). Reuse identical content on retry. The existing graph continues to point to the previous file until the new version is registered. Here is a fictional manifest showing the shape. Replace the example IDs, observations and source path with the product's own.

```json
{
  "schemaVersion": 1,
  "productId": "product",
  "categories": [{"id": "bookings", "title": "Bookings"}],
  "elements": [
    {
      "id": "booking-list", "category": "bookings", "role": "screen", "format": "screen-flow",
      "title": "Bookings", "summary": "Choose a booking to see its details.", "status": "implemented",
      "steps": [
        {"id": "empty", "title": "No bookings", "description": "With no bookings the screen shows an empty list and a link to the calendar."},
        {"id": "populated", "title": "Upcoming bookings", "description": "When a booking exists, selecting its row opens the booking details."}
      ],
      "sources": [{"path": "reports/booking-review.md", "label": "Bookings walkthrough"}],
      "relatedIds": ["booking-row"]
    },
    {
      "id": "booking-row", "category": "bookings", "role": "component", "format": "text",
      "title": "Booking row", "summary": "Shows the date and opens the selected booking.", "status": "implemented",
      "sources": [{"path": "reports/booking-review.md", "label": "Row interaction"}],
      "relatedIds": ["booking-list"]
    }
  ]
}
```

If a state has a screenshot, add `media: {"path":"sources/…/capture.png","alt":"What is visible"}` to that step using its actual imported path. A screen can be registered with text evidence alone.

5. Use the package format in [GRAPH-WRITES.md](../../_shared/GRAPH-WRITES.md). Set the current `expectedRevision` and include two `node` operations in one package. Upsert the existing catalogue artifact (or allocate a unique artifact ID for a new one) with `type: "artifact"`, a readable label, its report as `source` and `data: {artifactKind: "product-element-catalog", productId, manifestFile}`. On the existing product node preserve its label and source and patch `data: {productElementCatalogArtifactId: artifactId}`. Run `graph-write` first with `--dry` and then apply. On a revision conflict read the now-active manifest and merge again. Skip the write if the intended records are already present.
6. Open Product library → Design in this workspace. Select Screens and states on the board, open the screen, switch between the saved states, follow its component and return. Open the source and check the claim against it. Verify any saved image loads. Report the board link, the states you actually checked and any missing evidence.
