# Brand identity, from first message to handover

For a client who already has a site from us, or wants both. Research: `reports/Brand identity upsell for small agencies.md`. References: `BRANDS.md`.
Prices: MIND `06-Business/Sales-System/Upsells-2027.md`. The report suggests different ones and Ian has not decided, so ask before quoting.
Nothing goes to a client without Ian's yes.

## 0. Free check, five questions (the way in)
1. Can you read it at the size of a profile picture?
2. Does it work in one colour?
3. Cover the name: could it belong to a rival?
4. Do you have the file a printer asks for?
5. Do your site, Instagram and sign look like the same business?
Two or more "no": offer it. All "yes": tell them to keep what they have.

## 1. Choose the size of the job
| | Logo | Small identity | Full identity |
|---|---|---|---|
| Wordmark, mark, both together. Colour, dark, black, white. SVG, PDF, EPS, PNG, JPG | Yes | Yes | Yes |
| Browser and phone icons, profile picture | Yes | Yes | Yes |
| Colours, fonts, web guide, voice, photo rules | No | Yes | Yes |
| Instagram set, share image, email signature, card | No | Yes | Yes |
| Signs, packaging, clothing, naming, copy | No | No | Quoted one by one |
| Our time, at most | about 7 hours | about 15 hours | quoted |

50% to start, the rest before final files leave us. Usually 3 to 4 weeks, most of it waiting for answers.

## 2. The brief (form first, then a call)
- Business: what do people pay you for, and which job do you want more of?
- Customer: describe the last one you loved working with.
- Feeling: what should somebody feel ten seconds after finding you?
- True detail: where does the name come from? What is in the room? Who taught you?
- Rivals: three you lose work to, and what do they look like?
- Keep: is there anything people already recognise?
- Use: where will it live first? Van, window, Instagram, bottle?
- Rights: do you have the files of your current logo? Will you register a trademark, and where?
- Decision: who has the final say? Which date cannot move?

Finish together: "People should remember us as the ___ who ___." That goes in `brand.json` as `remember`.

## 3. Rival board and direction in words
Ten local rivals on one page: their colours, letters and symbols. That is the list of what we don't do. Then three sentences: the idea, how it looks, what it refuses. No pictures yet.
**Approval 1, in writing: the brief and the direction.**

## 4. Draw
- Three references from `BRANDS.md` for the way of thinking. Never the shape.
- Paper first, twenty small sketches. Then solid black. Colour comes last.
- The mark comes from something true about them. No lotus, leaf, sparkle or globe unless there is a second idea in it.
- AI pictures can help you think. Never deliver a raw one: rights are unclear and somebody else can get the same.
- An existing logo is never redrawn unless they are paying for exactly that.

## 5. The check, all eight must pass
| Test | How |
|---|---|
| Small | `brand/checks/size-test.png`: clear at 24 pixels. If 16 is mush, make a simpler version for the browser tab |
| One colour | Black on white, white on black, nothing lost |
| Real use | On their van, window or post, not on a blank page |
| Memory | Show it five seconds to someone, ask them to draw it an hour later |
| Swap | Put a rival's name beside it. If it fits, start again |
| Cover | Hide the name on a post. Still them? |
| Meaning | Searched for bad meanings in their languages and trade |
| Already taken | Image search, Logobook, company names, Instagram, and the trademark register of their country |

Say this, and only this: "We checked for obvious conflicts. This is not legal clearance." If they will register it, they need a trademark adviser.

## 6. Show it
One idea, finished, on real things from their business, live on a call. Start with their sentence from step 2. Then let them talk.
They send one written list. Two rounds at most, each about the brief and not about taste. **Approval 2, in writing: the final logo.**

## 7. Make the files
`clients/<slug>/brand.json`, then `node scripts/brand-kit.mjs <slug>` (`--logo` for the small job). Open `brand/index.html` at 1440 and 390, look at every picture.
Fonts: write the names, the licence and the link in `fontNote`. Never copy font files to a client unless the licence says so.
Print: the PDF has screen colours. Say so, and ask the printer for a proof. Do not promise CMYK, Pantone or stitch files.

## 8. Hand over, once the balance is in
`node scripts/brand-kit.mjs <slug> --handover` makes the numbered folder and the zip. Open the zip once on another device.
Put the guide online at `theirsite/brand`. Twenty minute call: which file for which job, post one thing together. Rights signed (below). Ask what should be next.
Thirty days later: look at their Instagram. If it drifted, the templates were too hard.

## Words for the agreement (draft, a solicitor reads it once before first use)
- Final files and rights pass to the client when the last payment arrives. Until then we own the work.
- We transfer all rights in the final chosen design. Ideas not chosen stay ours.
- Fonts and photos keep their own licences, listed in the handover.
- We may show the finished work as ours, unless the client says no in writing.
- We searched for obvious conflicts. That is not legal advice, and the client decides about registering.
- Two rounds are included. More work is agreed in writing first.
