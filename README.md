# Scoffee

An interactive website for a small handmade scone and coffee brand: a storybook, a scroll-driven baking story, a 3D flavour menu and a walk into the café.

> **Vibe-coded project.** I came up with the concept, page flow, scenes and brand look, generated the 3D scone models with AI tools, and directed and reviewed every version. Claude Code wrote the code. Not deployed yet.

## Screenshots

| Home | Storybook |
| :-: | :-: |
| <img src="docs/screenshots/home.jpg" alt="Home page hero with the scone collection"> | <img src="docs/screenshots/storybook.jpg" alt="Brand story in a notebook with turning pages"> |
| **Baking story** | **Menu and order** |
| <img src="docs/screenshots/baking-story.jpg" alt="Scroll-driven baking story"> | <img src="docs/screenshots/menu.jpg" alt="Flavour menu with an order receipt"> |
| **3D flavours** | **Café entrance** |
| <img src="docs/screenshots/flavour-3d.jpg" alt="Matcha Cream Cheese scone split open in 3D with its ingredients"> | <img src="docs/screenshots/cafe-entrance.jpg" alt="Café entrance at the start of the walkthrough"> |

## Highlights

- **Storybook:** the brand's story in a notebook whose pages turn.
- **Baking story:** gathering, mixing and baking a scone, animated with GSAP as the page scrolls.
- **3D flavours:** each scone splits open in three.js with its ingredients floating around it; drag to turn it.
- **Menu and order:** add flavours to a receipt, then send the order through WhatsApp.
- **Café walkthrough:** open the door and step inside to the cake cabinet.

## Tech stack

Laravel 13 · React 19 · TypeScript · three.js · GSAP · Tailwind CSS · Vite

## Run locally

Needs PHP 8.4, Composer and Node 20.19+.

```bash
composer run setup   # first time: dependencies, .env, app key, database, build
composer run dev     # PHP server and Vite together
```

Open http://localhost:8000/home for the home page; `/` is the café walkthrough. The home page videos (`public/videos`) are not in the repository, so those sections play without video.
