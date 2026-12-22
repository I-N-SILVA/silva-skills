---
name: silva-apple-design
description: >-
  Design, implement and review polished native Mac, iPhone and iPad workflows. Use when building
  or redesigning SwiftUI, AppKit or UIKit experiences. Use for "build a Mac app", "polish iPhone onboarding",
  or "make the iPad app feel native". Covers first-run guides, mascot motion, permissions,
  main navigation, settings, empty states and native workflow polish. Gather and archive shipped
  Mobbin references, adapt the patterns to the app’s identity, then verify the result in the native app.
---

# Silva Apple Design

Read [CONVENTIONS.md](CONVENTIONS.md). Use the project’s native components and design tokens.

1. **Start with the outcome.** Name the user action, the starting and successful states, and the quickest way to reach success. Identify what changes on Mac, iPhone and iPad. Read the existing screen and relevant [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/) before choosing an interaction.
2. **Check the reference archive.** Look in `docs/inspo/` and reuse valid references for the same job. For a new or substantially changed flow, use `silva-mobbin` to find two or three shipped examples. Search iOS for touch flows and desktop web for analogous desktop interactions. Use native Mac apps and Apple guidance for keyboard behavior, windowing and system permissions. Save the screenshots Mobbin provides with attribution intact. When an image is unavailable, record its source link and move forward.
3. **Record design decisions.** In `docs/inspo/<workflow>/README.md`, include the date, platform, screenshot link, durable source URL, observed pattern, and product-specific adaptation. Add desktop/iOS variants and the verification result. Keep the images in design documentation outside app bundles and public marketing. Use shipped patterns as evidence of convention and test the new interaction in its own context.
4. **Design for the platform.** On Mac, prefer normal window controls, resizing, a reachable default action, visible focus, keyboard shortcuts and pointer affordances. On iPhone, put essential actions within reach, use native controls and sheets, and test Dynamic Type. On iPad, use the available space and support split sizes and hardware keyboard input. Share semantic colors, type styles, component states and motion intent across platforms.
5. **Give motion a job.** Place the original character on welcome, during the guided task, and after actual completion. Use one action per step, with an optional practice example isolated from real data. Tie success and recovery to committed state. Offer exit and replay. Keep error and permission instructions literal. Animate briefly with no idle loop, respect Reduce Motion and keep controls usable during transitions.
6. **Verify the real workflow.** Save a native capture of the normal, compact and relevant dark or accessibility layouts. Run the actual state transition with safe test data. Check keyboard or touch access, accessibility labels and traversal, reduced motion, optional permission denial, and recovery from interruption. Record what passed and which device or assistive-technology checks remain.
7. **Check public assets when the ship includes a product page.** Reuse approved marketing artwork for the share card. Use a versioned HTTPS image URL and verify server-rendered Open Graph and Twitter metadata and the public image response. Invoke `silva-og` when diagnosing a stale preview.

## Native review

- Mac. Review the minimum supported window size and keep the next action reachable. Walk through the default action with Return, a real keyboard shortcut, and restore focus after dismissing a panel or sheet.
- iPhone and iPad. Review a compact iPhone and an iPad split-size layout. Save a second capture with an accessibility Dynamic Type size when the flow has substantial copy.
- Motion. Check the actual animation and its static equivalent. A staged completion screenshot cannot prove that the action succeeds.

## Reference record

| Source and screenshot | Observed behavior | Adaptation | Native evidence |
|---|---|---|---|
| App, platform, flow, source URL, local image | One reusable interaction | Named screen, state or component | Device or window size, action and outcome |
