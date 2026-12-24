# Project Newt

Ask a question and see it happen. The AI turns a question into a scene (equations and things to draw); Newt's own solver works out the motion and draws it.

## Two sites from this one repo

- **Open site:** no settings. All 27 scenes, the tools, Archer, the worked example and simple typed questions. The AI is off.
- **Teacher site:** a second Vercel project from the same repo, with two Environment Variables:
  - `TEACHER_CODE`: at least 8 characters. Every page asks for it (any user name, the code as the password).
  - `GEMINI_API_KEY`: from Google AI Studio.

Redeploy after changing a variable. Open `/api/ask` on the teacher site to check: `{"on":true}` means it is ready.

The Gemini API terms say the key holder must be 18 or older and that it must not be used on a site under-18s are likely to use, so give the code to teachers only. On the free tier Google may use what is typed to improve its products: never enter students' names or details. Never put a key or the code in a file here.

## Files

- `engine.js` reads the maths and solves the motion (4th-order Runge-Kutta, with an exact search for each collision)
- `render.js` draws in 2D and 3D
- `scenes.js`, `library.js` the ready-made scenes
- `extra.js` skipping stones, the worked example and the maths behind Archer
- `dive.js` the scroll through the pond
- `next.js` Archer: a photo of anything in, what happens next out (AI), plus drawn examples
- `archer.js` the throwing game, and measuring a throw in a video (no AI)
- `friends.js` the Otter (problem to equations) and Lantern (ask about a photo) pages
- `shells.js` Otter's worked problems, `cases.js` Lantern's cases, `room.js` the water behind the pages
- `prompt.js` the instructions given to the AI
- `app.js`, `home.js`, `index.html` the page
- `host.js` provides AI, saving and speech outside claude.ai
- `middleware.js`, `lib/lock.js` the teacher code
- `api/ask.js` passes questions to the AI and keeps the key secret
