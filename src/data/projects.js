// The projects shown on /projects, in display order. Plain data (no JSX), so the build
// (vite.config.js) can read it for prerendering and the sitemap.
//
// `slug` is the project's URL: /projects/<slug> opens the page with that card expanded.
// public/projects/ holds the screenshots, so a slug must never match a folder or file
// name there (Netlify would have two things to serve at one path).
//
// `featured` puts a project on Home: a one-line summary and one measured outcome, as a
// sentence (`result`) and as a number (`stat`, with `short` on its card and `measure`
// in the panel). They must match the case study and the résumé. `view` is where it lives in the
// room (studio/framing.js), and `screens` the monitor's two screenshots (studio/draftDemo.js).
//
// `inRoom` is what the others say when they're opened in the Room, and `demo`, for all of
// them, describes what the screen there plays. `openFacts` puts the two together.
export const projects = [
  {
    // Copy, facts, and status come from the project's portfolio handoff, updated for the
    // December 2026 redesign (lens names and the call-first Assistant from the repo README
    // and PRs #167–#190). The screenshots are from a mock draft on the hosted demo (slot 5):
    // three at pick 2.08, and the review once all 15 rounds were done. The main one is the
    // Assistant in a 960x600 window, so the whole recommendation fits and stays readable
    // at card size.
    slug: 'draft-assistant',
    name: 'Fantasy Draft Assistant',
    eyebrow: 'Fantasy football · TypeScript',
    short: 'Who can I wait to draft?',
    description: 'While I’m on the clock, the Draft Assistant makes one call, explains why it can’t wait, and estimates who will still be available when I pick again.',
    featured: {
      summary: 'Live fantasy draft advice, beside your league’s draft room',
      result: 'I rebuilt multi-tab saving with IndexedDB, cutting lost changes from 3,893 to zero in a 9,000-change stress test.',
      stat: '3,893 → 0',
      short: 'lost changes',
      measure: 'lost changes in a 9,000-change stress test',
      name: 'Draft Assistant',
      view: 'monitor',
      screens: ['/projects/fantasy-draft-assistant/assistant.webp', '/projects/fantasy-draft-assistant/assistant-compare.webp'],
    },
    inRoom: { demo: 'A cursor presses Compare top 4, and the four best available players appear side by side. The top two, Saquon Barkley and Kyren Williams, fill the screen.' },
    highlight: 'In the mock draft shown here, Saquon Barkley is the last running back in his tier, and all four teams picking before my next turn still need one. He has a 33% chance of lasting to 3.05.',
    screenshot: {
      type: 'image',
      src: '/projects/fantasy-draft-assistant/assistant.webp',
      width: 1920,
      height: 1200,
      position: 'top left',
      alt: 'Assistant at pick 2.08 saying “Draft Saquon Barkley” because all four teams picking before 3.05 still need a starting RB: 33% available at 3.05, +84 over a fill-in, the last RB in Tier 3, and the quarterbacks likely to last if I wait.',
      caption: 'Mock draft · Pick 2.08',
    },
    gallery: [
      {
        src: '/projects/fantasy-draft-assistant/board.webp',
        width: 2000,
        height: 1250,
        alt: 'Full draft workspace at pick 2.08: the draft board with my turn highlighted, available players with Saquon Barkley recommended and each player’s value and chance of lasting to 3.05, and the roster panel.',
        caption: 'Pick 2.08 in a mock draft. The board, available players and my roster update together.',
      },
      {
        src: '/projects/fantasy-draft-assistant/assistant-compare.webp',
        width: 2000,
        height: 1250,
        alt: 'Compare top 4 at pick 2.08: Saquon Barkley, Kyren Williams, Derrick Henry and Josh Allen side by side on tier, chance of lasting to 3.05, season range, points over a fill-in and expert rank, above the best available players and a panel showing a 22.3-point cost of waiting on Barkley.',
        caption: 'Compare top 4 lines up the alternatives. Waiting on Barkley until 3.05 would cost about 22 points.',
      },
      {
        src: '/projects/fantasy-draft-assistant/draft-review.webp',
        width: 2000,
        height: 1250,
        alt: 'Draft review after a finished mock draft: an A+ grade, ranked 1st of 12 with 1,959 projected starter points; a bar chart comparing all 12 teams at each position, with grades from A+ at wide receiver to F at kicker; and lists of what went well, what could improve and waiver targets.',
        caption: 'When the draft ends, the Assistant grades each position against the other teams’ and lists what could improve.',
      },
    ],
    caseStudy: [
      {
        label: 'Problem',
        text: 'In a snake draft, I might pick twice in quick succession or wait nearly two rounds. The same player ranking can lead to a different decision depending on that gap.',
      },
      {
        label: 'Design',
        text: 'I built a React draft board and a Chrome side panel that share one record of the draft. The panel stays beside the league’s draft room while the clock runs.',
        points: [
          'Three ways to rank. Fits my roster, the default, follows expert rankings among players who still fit my lineup. Best value also weighs league value, roster fit and the cost of waiting. Best overall follows the rankings alone.',
          'The Assistant leads with one call and the reason it can’t wait, then the season range, expert consensus, and who is likely to last until my next pick. A rail shows the teams picking before me and what they still need.',
          'Projections, values and season ranges all follow the league’s own scoring. If a league pays for each carry, running backs move up everywhere. A practice draft has the same setting.',
          'A local server streams picks to both views. During an outage I can enter picks by hand and reconcile them when the connection returns.',
          'The assistant pauses live recommendations if essential data goes stale. I can still follow the board.',
        ],
      },
      {
        // Numbers: PRs #98 (before) and #117 (after), also in the agent-friendly post.
        label: 'Saving',
        text: 'Two open tabs could overwrite each other’s changes. In a stress test, 3,893 of 9,000 confirmed changes were gone after a reload. I moved saving into IndexedDB transactions that read the latest record before each write, and the same test then kept all 9,000.',
      },
      {
        label: 'Try it',
        text: 'The hosted demo lets you practice a mock draft. Live sync runs locally. I’ve verified Sleeper so far. The Yahoo and ESPN adapters still need live testing.',
      },
    ],
    // Connection paths follow the repo README ("Provider support and current limits"):
    // Sleeper and Yahoo use local server polling; ESPN uses Chrome extension observations.
    // The example follows the pick 2.08 mock draft in the screenshots.
    architecture: {
      scenario: 'your pick at 2.08 in a mock draft',
      lanes: [
        {
          label: 'Player data',
          nodes: [
            {
              label: 'Sleeper + FantasyPros inputs',
              detail: 'Player data from Sleeper and rankings from FantasyPros are the base every recommendation is built on.',
              example: ['$ pnpm dev:live', 'refreshing Sleeper + FantasyPros inputs…'],
            },
            {
              label: 'Refresh + identity scripts',
              detail: 'Rebuild player identities so the same player matches across sources, then validate the Core Draft Data.',
              example: ['rebuild player identities', '  Sleeper "Saquon Barkley" = FantasyPros "Saquon Barkley"', 'validate Core Draft Data'],
            },
            {
              label: 'Readiness gate',
              detail: 'Missing or stale player data or rankings block live recommendations. Optional signals can drop out without stopping the draft.',
              example: ['core inputs      fresh ✓', 'optional signal  missing → still drafting', '→ live recommendations unlocked'],
            },
          ],
        },
        {
          label: 'Sleeper + Yahoo picks',
          nodes: [
            {
              label: 'Provider draft',
              detail: "You connect a draft by URL or ID and confirm your slot, scoring, roster settings, and keepers. Picks are still made in the provider's own draft room.",
              example: ['$ draft connect sleeper:<draft-id> --slot 5', '2.07  Ashton Jeanty', '2.08  My Team · on the clock'],
            },
            {
              label: 'Local server polling',
              detail: 'For Sleeper and Yahoo, the local server polls the provider for new picks. If the connection stalls, the board flags the delay and you can record provisional picks until it reconnects.',
              example: ['poll sleeper → 1 new pick (2.07)', '', 'outage during the Sleeper rehearsal:', '  provisional pick 14: Ashton Jeanty', '  reconnect → official pick 14 matches', '→ Confirmed · 1'],
            },
            {
              label: 'Canonical draft snapshot',
              detail: 'The server keeps one canonical snapshot of the draft in memory, with picks, keepers, settings, and rosters. Every view reads from it.',
              example: ['snapshot  picks, keepers, settings, rosters', 'last pick 2.07', 'clock     2.08 → My Team'],
            },
          ],
        },
        {
          label: 'ESPN picks',
          nodes: [
            {
              label: 'Signed-in ESPN tab',
              detail: 'ESPN is not polled. The draft is read from your own signed-in tab, which has to stay open, and the observer must start before the page opens its live draft connection.',
              example: ['(not used in this Sleeper draft)', 'ESPN draft tab · signed in · kept open'],
            },
            {
              label: 'Extension observations',
              detail: "The Chrome extension sends sanitized draft state to the local server and never forwards account credentials. Its side panel sits beside any provider's draft room.",
              example: ['observation → draft state only', 'no account credentials forwarded', '> 5 min from server time → rejected'],
            },
            {
              label: 'Paired local server',
              detail: 'Both local services bind to loopback, and every API request needs the pairing token from pnpm sync:pair.',
              example: ['$ pnpm sync:pair', '→ paste the token into extension Options', 'requests without the token → refused'],
            },
          ],
        },
        {
          label: 'Advice',
          nodes: [
            {
              label: 'Shared TypeScript calculations',
              detail: 'Three lenses (Fits my roster, Best value, Best overall) weigh roster fit, tiers, positional depth and the chance a player lasts to your next pick.',
              example: ['Fits my roster @ 2.08', '  Saquon Barkley   Tier 3 · 1 RB left', '  33% available at 3.05', '→ all 4 teams before 3.05 need an RB'],
            },
            {
              label: 'React workspace + Assistant',
              detail: 'The board, available players with tiers and season ranges, queue, and roster. The Assistant makes one call and says why, compares the top four, says whether you can wait, and shows who picks before you.',
              example: ['Q: Can I wait on Barkley until 3.05?', '→ 33% he is still there', '  cost of waiting 22.3 pts'],
            },
            {
              label: 'CLI + offline replay',
              detail: 'The same advice and readiness gates in a terminal, plus waiting analysis and an NDJSON watch stream. Export a session to replay its picks offline.',
              example: ['$ draft recommend --lens ranked-fit --limit 5', '$ draft wait <player-id>', '$ draft replay session.json --pick 24'],
            },
          ],
        },
      ],
    },
    tech: ['TypeScript', 'React', 'Node.js', 'Server-Sent Events', 'Chrome Extensions', 'Vitest'],
    repo: 'https://github.com/AzaanKH/fantasy-draft-assistant',
    // Cloudflare Pages build in preview mode: mock drafts only, no provider sync.
    demo: 'https://fantasy-draft-demo.pages.dev/draft',
  },
  {
    // Copy and facts come from the mac-dynamic-notch README and source. The card's visual
    // is a drawn re-creation of the compact surface (NotchDemo), not a screen recording.
    slug: 'notchrouter',
    name: 'NotchRouter',
    eyebrow: 'macOS · Swift',
    short: 'Coding agent activity on your Mac',
    description: 'NotchRouter shows when a coding agent needs my attention, right in the Mac’s notch. I can check a request and jump back to the session that sent it.',
    featured: {
      summary: 'Coding agent activity in your Mac’s notch',
      result: 'I cut its CPU use from 20–27% to 0–1% while agents run.',
      stat: '20–27% → 0–1%',
      short: 'CPU use',
      name: 'NotchRouter',
      view: 'laptop',
    },
    inRoom: {
      measure: 'CPU use while agents run',
      demo: 'The MacBook opens, and Claude Code asks for a review in its notch.',
      recording: { src: '/room/clips/notchrouter-loop.mp4', poster: '/room/clips/notchrouter-poster.webp', width: 908, height: 568, label: 'NotchRouter’s panel opening over the notch' },
    },
    highlight: 'An approval request takes priority over music, downloads and my focus timer.',
    screenshot: {
      type: 'notch',
      caption: 'Notch preview',
    },
    caseStudy: [
      {
        label: 'Problem',
        text: 'A terminal in another Space can sit waiting for approval while I assume the agent is still working. I wanted to see that moment without keeping the terminal in view.',
      },
      {
        label: 'Design',
        text: 'I built the panel in AppKit and SwiftUI. The challenge was deciding what deserved the tiny strip of space beside the camera.',
        points: [
          'The panel shows one activity at a time. Hovering reveals a preview, and a click opens the full history and controls.',
          'Codex and Claude Code hooks send updates through a local command-line tool. Each task keeps the same ID from the first prompt to the final result, and a T3 Code thread stays one activity.',
          'A single spring drives the panel, its outline and its contents so they expand together, even on an external display. Content clears before the outline moves and returns as it settles, so text never reflows mid-spring.',
        ],
      },
      {
        label: 'Edge case',
        text: 'A quiet agent might have lost its connection. After five minutes without an update, the panel marks it disconnected. Routine heartbeats reset the clock without filling the history with duplicates. When Claude Code hits a usage limit, the activity shows Limited with the reset time instead of staying Working.',
      },
      {
        label: 'Performance',
        text: 'A working agent’s icon used to pulse forever, so the notch redrew every frame for as long as any agent ran: 20–27% CPU for NotchRouter, plus about 50% for WindowServer. Now it pulses once per update, and NotchRouter idles at 0–1% with five agents running.',
      },
      {
        label: 'Try it',
        text: 'Build the app from source on macOS 14 or later. You can send a sample activity with notchctl before connecting an agent.',
      },
    ],
    // Commands, states, and paths are from the README and PR #5 (agent hooks, the Limited
    // state, the heat fix); the example follows one Claude Code turn.
    architecture: {
      scenario: 'a Claude Code turn that needs your approval',
      lanes: [
        {
          label: 'Agent to notch',
          nodes: [
            {
              label: 'Agent hooks',
              detail: 'Installed with notchctl install-claude-hooks or install-codex-hooks. Each lifecycle event maps onto an activity state. Claude’s frequent hooks run in the background, and if the app is closed a hook exits in about 24 ms, so it never holds up the agent.',
              example: ['UserPromptSubmit  → running', 'PermissionRequest → needs_approval', 'PostToolUse       → running (heartbeat)', 'StopFailure       → limited', 'Stop              → succeeded'],
            },
            {
              label: 'notchctl',
              detail: 'The bundled CLI. Any agent, script, or Shortcut can send an activity with a stable ID and update it as the work changes state.',
              example: ['$ notchctl send --id checkout-42 \\', '    --source "Claude Code" \\', '    --title "Review checkout changes" \\', '    --state needs_approval'],
            },
            {
              label: 'Private socket + token',
              detail: 'Requests go to a Unix socket in a directory only your account can read, with a bearer token. Bodies are capped at 64 KiB, requests at 10 seconds, and connections at 64. Rotating the token drops open connections.',
              example: ['POST /v1/activities', 'Authorization: Bearer <token>', '→ 64 KiB · 10 s · 64 connections max'],
            },
          ],
        },
        {
          label: 'Notch',
          nodes: [
            {
              label: 'Activity store',
              detail: 'Keeps the history and liveness of every activity. Unfinished activities without an update for five minutes are marked Disconnected, while finished ones keep their result. Identical heartbeats refresh liveness without adding history.',
              example: ['checkout-42  needs_approval', 'last update  12 s ago', 'no update for 5 min → Disconnected'],
            },
            {
              label: 'Compact surface',
              detail: 'Shows one signal at a time. An agent that needs you takes priority over downloads, the focus timer, and music, and the panel springs open from the notch.',
              example: ['Claude Code · Needs review', 'Review checkout changes'],
            },
            {
              label: 'Expanded panel',
              detail: 'The six sections cover activity, focus, files, music, clipboard history and system status. Selecting a request takes you to the source app to approve it.',
              example: ['1 Activity  2 Focus  3 Files', '4 Music     5 Clipboard  6 System', 'Open → action_url in the source app'],
            },
          ],
        },
      ],
    },
    tech: ['Swift 6', 'SwiftUI', 'AppKit', 'Swift Testing', 'Unix sockets', 'Native messaging', 'Sparkle'],
    repo: 'https://github.com/AzaanKH/mac-dynamic-notch',
  },
  {
    // Copy, model details, and evaluation numbers come from the football repo README.
    // The screenshot is the live site's week 5 RB comparison; the architecture
    // example follows it.
    slug: 'start-sit',
    name: 'Start/Sit Predictor',
    eyebrow: 'Fantasy football · Machine learning',
    short: 'Who starts this week?',
    description: 'Pick two players for the same lineup spot. The predictor compares their weekly fantasy points and shows a range of likely scores for each.',
    method: '2025 weeks 5–18. Both players had a projection of at least 5 points and finished at least 3 points apart.',
    inRoom: {
      name: 'Start/Sit',
      summary: 'Weekly fantasy projections for two players, with a likely range for each',
      stat: '74.3%',
      measure: 'of running back matchups called right, in weeks held out of training, leaving out finishes within 3 points and projections under 5',
      demo: 'Two likely score ranges appear. Kyren Williams projects 18.7 points, 3.1 more than James Cook, so he starts.',
    },
    highlight: 'On weeks held out of training, the predictor picked the higher-scoring running back 74.3% of the time. Using the last three games alone got 68.3%.',
    screenshot: {
      type: 'image',
      src: '/projects/start-sit-compare.webp',
      width: 805,
      height: 650,
      // Shown whole on the site's own green, so the verdict and both point totals are
      // never cropped, whatever shape the frame takes.
      fit: 'contain',
      background: '#173a29',
      alt: 'Start/Sit comparing two running backs for week 5 of 2026: Start Kyren Williams, projected 18.7 PPR points, 3.1 more than James Cook at 15.6, each with an 80% range bar.',
      caption: 'Week 5 · Running backs',
    },
    caseStudy: [
      {
        label: 'Problem',
        text: 'A three-point lead in projected scoring looks decisive until you see how much the two players’ likely scores overlap. I wanted that uncertainty on the lineup screen.',
      },
      {
        label: 'Model',
        text: 'My own features didn’t consistently beat Sleeper’s pregame projections. I kept those projections as the starting point and tested whether a correction helped each position.',
        points: [
          'I keep a correction only if it reduces average error without hurting lineup decisions. XGBoost handles players without a projection.',
          'I calibrate the low and high estimates on recent weeks to target 80% coverage. In the test period, the ranges covered 77.8% of running back scores.',
          'The Python pipeline runs locally and publishes a validated snapshot. The hosted comparison runs entirely from static files.',
        ],
      },
      {
        label: 'Results',
        text: 'I tested weeks 5–18 of 2025 against a three-game average. Accuracy rose from 68.3% to 74.3% for running backs, 65.6% to 70.9% for receivers and 59.7% to 62.2% for quarterbacks. The test excludes close finishes, so it can’t tell us how often the model wins a toss-up.',
      },
    ],
    architecture: {
      scenario: 'a week 5 running back start/sit',
      lanes: [
        {
          label: 'Local, weekly',
          nodes: [
            {
              label: 'Sleeper + ESPN sync',
              detail: "Reads the current season and week from Sleeper, then syncs only what's missing: the schedule, stats for finished weeks, and Sleeper's projections. In the offseason the stat syncs skip cleanly.",
              example: ['$ python setup_season.py --dry-run', 'schedule · stats · projections', '$ python setup_season.py'],
            },
            {
              label: 'Postgres feature pipeline',
              detail: 'Turns weekly stats into features: rolling averages, reliability flags for thin early-season samples, efficiency, consistency, usage trends, and matchup context. Only games a player actually played count.',
              example: ['rolling   points over 3 / 5 / 10 games', 'reliable  games played, prior-season blend', 'form      boom rate, bust rate, floor', 'matchup   opponent defense, snap share, rest'],
            },
            {
              label: 'Weekly predictor',
              detail: "The point estimate is Sleeper's projection, plus a shallow correction only where it measurably helps. Quantile models give the 80% range, calibrated on the latest weeks. Temporal splits only.",
              example: ['point   Sleeper projection (+ correction)', 'range   p10 / p90, conformal (CQR)', 'no projection → XGBoost fallback'],
            },
            {
              label: 'Evaluation vs baselines',
              detail: 'Every modeling choice is checked against a 3-game average and the previous standalone model on held-out weeks, by error, start/sit accuracy, and range coverage.',
              example: ['$ python evaluation.py rb', 'RB  3-game avg  5.35 MAE  68.3%', 'RB  current     4.69 MAE  74.3%', '80% range coverage  77.8%'],
            },
          ],
        },
        {
          label: 'Published',
          nodes: [
            {
              label: 'Static JSON snapshot',
              detail: 'Predictions are exported to JSON, 200 sampled requests are verified against the local predictor, and the snapshot is uploaded as a GitHub Release asset.',
              example: ['$ ./scripts/publish-data.ps1', 'export → verify 200 samples', '→ predictions.json.gz (release asset)'],
            },
            {
              label: 'Cloudflare Pages build',
              detail: 'Each build downloads the snapshot and validates every manifest file. If anything is missing or invalid, the build fails and the current deployment stays live. No hosted API or database.',
              example: ['$ npm run build:site', 'download snapshot · validate manifest', '→ football-start-sit.pages.dev'],
            },
            {
              label: 'Start/Sit comparison',
              detail: 'Choose a week and position to compare projected PPR points. Each range targets 80% coverage across many predictions.',
              example: ['week 5 · RB', 'Kyren Williams  18.7', 'James Cook      15.6', '→ Start Kyren Williams (+3.1)'],
            },
          ],
        },
      ],
    },
    tech: ['React', 'shadcn/ui', 'Python', 'Flask', 'PostgreSQL', 'TimescaleDB', 'XGBoost', 'Cloudflare Pages'],
    repo: 'https://github.com/AzaanKH/football',
    demo: 'https://football-start-sit.pages.dev',
  },
  {
    slug: 'devenv-mcp',
    name: 'DevEnv MCP Server',
    eyebrow: 'Developer tools · Python',
    short: 'Local environments for AI assistants',
    description: 'When a dev server won’t start, an AI assistant can use this MCP server to find what’s occupying the port, inspect Docker containers and check Python environments.',
    inRoom: {
      name: 'DevEnv MCP',
      summary: 'Lets an AI assistant inspect ports, containers and Python environments',
      stat: '5.1 → 1.2 seconds',
      measure: 'to list Python environments',
      demo: 'An assistant finds that node is using port 3000, then waits for confirmation before stopping it.',
    },
    highlight: 'The assistant can look up a process immediately. Stopping it requires confirmation.',
    // Illustrative tool calls and results for a port conflict.
    screenshot: {
      type: 'terminal',
      title: 'Example · port 3000 is busy',
      session: [
        { command: 'devenv_port_list()', output: 'Port 3000 · node · PID 4812' },
        { command: 'devenv_process_list()', output: 'PID 4812 · node · dev server' },
        { command: 'devenv_port_kill(port=3000)', output: 'Waiting for your confirmation', warn: true },
      ],
      status: ['FastMCP', '20 tools', '4 tool groups'],
    },
    caseStudy: [
      {
        label: 'Problem',
        text: 'A port number in an error message says little about what’s already running. I wanted an assistant to inspect the machine before suggesting a fix.',
      },
      {
        label: 'Design',
        text: 'I built 20 tools with FastMCP for Docker, Python environments, processes and system health.',
        points: [
          'Each inspection returns structured data. For a Python environment, the assistant gets its path, Python version, package count and a validity flag.',
          'The server asks for confirmation before removing a container, deleting an environment or stopping the process on a port.',
        ],
      },
      {
        label: 'Speed',
        text: 'The slow part of listing environments was starting Python and pip over and over. I used asyncio to inspect environments concurrently and run the two checks together within each one. In the repo’s benchmark, that cut discovery from 5.1 seconds to 1.2.',
      },
    ],
    // Tool names, signatures, and model fields are from the devenv-mcp source; the
    // example's venv names, versions, and counts are illustrative.
    architecture: {
      scenario: 'the assistant lists your Python environments',
      lanes: [
        {
          label: 'Request path',
          nodes: [
            {
              label: 'AI assistant',
              detail: 'An MCP client calls a tool by name with typed arguments. Here the assistant wants to know which virtual environments exist before it installs anything.',
              example: ['devenv_venv_list(', '  working_dir=".",', '  include_global=True,', ')'],
            },
            {
              label: 'FastMCP server',
              detail: 'Registers each tool from its Python signature and docstring, so the assistant sees a typed schema for every argument and return value.',
              example: ['tool    devenv_venv_list', 'args    working_dir: str', '        include_global: bool', '        name_pattern: str | None', 'returns list[VenvInfo]'],
            },
            {
              label: 'Typed tool router',
              detail: 'Checks the arguments against that schema and dispatches the call. Read-only tools run immediately. Before an action like deleting an environment, the server requests confirmation through MCP.',
              example: ['venv_list → read-only, runs now', '', 'docker_remove_container("api") →', '  ctx.elicit("Are you sure you want to', "    remove container 'api'?\")", '→ runs only if confirm = true'],
            },
            {
              label: 'Docker / venv / process / health providers',
              detail: 'Do the actual work. venv_list looks in ./venv, ./.venv, and ~/.venvs, then inspects every match at once with asyncio.gather instead of one by one.',
              example: ['found 3 venvs', 'await asyncio.gather(', '  _get_venv_info(".venv"),', '  _get_venv_info("~/.venvs/ml"),', '  _get_venv_info("~/.venvs/old-env"),', ')'],
            },
          ],
        },
        {
          label: 'Response path',
          nodes: [
            {
              label: 'psutil + subprocess',
              detail: 'For each venv, its own Python and pip run in parallel subprocesses. Other tools read ports, processes, CPU, memory, and disk through psutil, the same way on Windows, macOS, and Linux.',
              example: ['$ .venv/bin/python --version', 'Python 3.11.5', '$ .venv/bin/pip list --format=json', '[ … 42 packages ]'],
            },
            {
              label: 'Pydantic response schemas',
              detail: 'Read and query tools (container lists, logs, stats, venvs, packages, health) return validated Pydantic models. Action tools such as start, stop, remove, and port kill return a short status message instead.',
              example: ['VenvInfo(', '  name=".venv",', '  python_version="3.11.5",', '  packages_count=42,', '  is_valid=True,', ')'],
            },
            {
              label: 'AI-readable results',
              detail: 'The assistant gets the same fields every time, so it can reason over them, like noticing a broken venv from is_valid=False rather than parsing shell output.',
              example: ['→ "You have 3 environments. .venv runs', '   Python 3.11.5 with 42 packages.', '   old-env is broken (is_valid=False)."'],
            },
          ],
        },
      ],
    },
    tech: ['Python', 'FastMCP', 'asyncio', 'Pydantic', 'psutil', 'Docker'],
    repo: 'https://github.com/AzaanKH/devenv-mcp',
  },
  {
    // Coursework: the Paxos lab from the DSLabs framework (github.com/emichael/dslabs,
    // labs/lab3-paxos). The solution can't be published, so there is no repo link. What
    // the system does and every number here come from the lab's public spec (README) and
    // its test suite (PaxosTest.java): cluster sizes, timings, drop rate, and limits are
    // the tests' own. The card's diagram is the suite's 5-server, 3 / 2 partition.
    slug: 'paxos',
    name: 'Paxos Replicated State Machine',
    eyebrow: 'Distributed systems · Java',
    short: 'Keeping replicas in agreement',
    description: 'I built a key-value store that keeps accepting writes when a majority of its servers can reach each other. Multi-Paxos gives them a shared order for every command.',
    inRoom: {
      name: 'Paxos',
      summary: 'A key-value store that keeps accepting writes while most of its servers can reach each other',
      stat: '3 of 5',
      measure: 'servers are enough to commit a write',
      demo: 'Five servers split into groups of three and two. The three agree and save a write; the two wait.',
    },
    highlight: 'Split five servers into groups of three and two. Only the group of three can commit a new write.',
    screenshot: {
      type: 'quorum',
      title: 'Consensus under partition',
      nodes: 5,
      quorum: 3,
      phases: ['Prepare', 'Promise', 'Accept', 'Decided'],
      status: ['Java', 'Multi-Paxos', '27 lab tests'],
    },
    caseStudy: [
      {
        label: 'Problem',
        text: 'A client sends a write and loses the reply. It tries again just as the network splits. How can the servers agree on what happened and avoid applying the write twice?',
      },
      {
        label: 'Protocol',
        text: 'I implemented Multi-Paxos in Java for the DSLabs course project. Each server can propose commands, vote on them and execute the agreed log in order.',
        points: [
          'A leader steps down when it sees a higher ballot. A follower waits for two missed heartbeat checks before starting an election.',
          'Servers catch up on missing decisions before executing later entries. They can reclaim a log slot once every server has executed it.',
          'The store recognizes retried commands, even when the same request reaches two different slots.',
        ],
      },
      {
        label: 'Testing',
        text: 'The lab’s 27 tests include concurrent appends, dropped messages and a server switching sides during a partition. Model checking explores different message orders to look for two servers choosing different commands for the same slot.',
      },
      {
        label: 'Source',
        text: 'The course publishes the specification and test suite. My implementation stays private under the course policy.',
      },
    ],
    // The example walks one textbook Paxos round on the 3 / 2 split drawn on the card.
    architecture: {
      scenario: 'agreeing on one log slot while the network is split 3 / 2',
      lanes: [
        {
          label: 'Consensus round',
          nodes: [
            {
              label: 'Client request',
              detail: 'A client sends its command to the servers and waits for one reply. Every server that executes the log must see the same command in the same slot.',
              example: ['Put("k", "v")', '→ sent to every server'],
            },
            {
              label: 'Leader',
              detail: 'The server with the highest ballot. It wins a majority of promises once, then proposes each new command for the next free slot.',
              example: ['ballot 5, server 1', 'Prepare(5) → every reachable server', 'Accept(5, slot 7, Put) once a majority promises'],
            },
            {
              label: 'Acceptors / quorum',
              detail: 'Promise to ignore lower ballots, then accept. A slot is decided once a majority, 3 of 5, accepts it.',
              example: ['Promise(5) × 3     quorum 3/5 ✓', 'Accepted(5, slot 7) × 3', '→ slot 7 is decided'],
            },
            {
              label: 'Execute + reply',
              detail: 'Each server executes decided slots in order, with no gaps, on its own copy of the store. The client gets its result once the command has run.',
              example: ['slot 6 done → run slot 7', 'reply PutOk to the client'],
            },
          ],
        },
        {
          label: 'Lab test harness',
          nodes: [
            {
              label: 'Partitions',
              detail: 'Tests cut the network into groups and heal it again. Only the group with a majority can commit new commands.',
              example: ['split  {1, 2, 3} | {4, 5}', 'minority: Prepare(6) → 2 promises', '→ needs 3, cannot decide'],
            },
            {
              label: 'Unreliable network',
              detail: 'The unreliable tests deliver only 80% of messages, in no guaranteed order, so every step has to be safe to retry.',
              example: ['deliver rate 0.8', 'Accepted from server 3 is lost', '→ leader resends, slot still decided once'],
            },
            {
              label: 'Invariants + search',
              detail: 'After each run the tests check that clients got correct results and that no two servers hold different commands in a slot. Search tests check the same over explored message orderings.',
              example: ['RESULTS_OK ✓', 'LOGS_CONSISTENT ✓', 'search: no state with two values in one slot'],
            },
          ],
        },
      ],
    },
    tech: ['Java', 'Multi-Paxos', 'Replicated state machine', 'Model checking'],
    reference: { href: 'https://github.com/emichael/dslabs/tree/master/labs/lab3-paxos', label: 'Lab spec' },
  },
]

export const getProject = (slug) => projects.find((project) => project.slug === slug)

// What an open project says beside its screen, on Home and in the Room.
export const openFacts = ({ name, featured, inRoom }) => ({ name, ...featured, ...inRoom })
