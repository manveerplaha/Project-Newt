# Project Newt

Ask a question and see it happen. The AI turns a question into a scene (equations and things to draw); Newt's own solver works out the motion and draws it.

## Put it online

1. In this folder run `npx vercel --prod` and accept the suggested answers. The site is live, with all 26 scenes working.
2. For typed questions, photos and quizzes, add a Claude API key: Vercel > your project > Settings > Environment Variables > `ANTHROPIC_API_KEY`. Then run `npx vercel --prod` again.
3. For your own address: Vercel > your project > Settings > Domains > add `newt.manveerplaha.com`.

Never put the key in a file here. Everyone's questions are paid from your key, so set a spending limit in the Claude Console. The built-in limit of 15 questions per visitor every 10 minutes is only a basic guard.

## Files

- `engine.js` reads the maths and solves the motion (4th-order Runge-Kutta, with an exact search for each collision)
- `render.js` draws in 2D and 3D
- `scenes.js`, `library.js` the 26 ready-made scenes
- `prompt.js` the instructions given to the AI
- `app.js`, `home.js`, `index.html` the page
- `api/ask.js` the only server code: passes questions to Claude and keeps the key secret
- `host.js` provides AI, saving and speech outside claude.ai
