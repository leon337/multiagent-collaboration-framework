# Playwright CLI — documentação pública coletada

Fonte: https://playwright.dev/agent-cli/introduction

Conteúdo extraído de páginas públicas para estudo e indexação; direitos autorais permanecem com seus autores.

## /agent-cli/introduction

Fonte: https://playwright.dev/agent-cli/introduction

### Playwright CLI

A command-line interface for browser automation designed for coding agents. Token-efficient commands and installable skills let agents balance browser automation with large codebases and reasoning within limited context windows.

#### Example 

~~~
$ playwright-cli open https://demo.playwright.dev/todomvc --headed $ playwright-cli type "Buy groceries" $ playwright-cli press Enter $ playwright-cli type "Water flowers" $ playwright-cli press Enter $ playwright-cli check e21 $ playwright-cli screenshot
~~~

After each command, the CLI outputs the current page state:

~~~
### Page - Page URL: https://demo.playwright.dev/todomvc/#/ - Page Title: React - TodoMVC ### Snapshot - [Snapshot](.playwright-cli/page-2026-02-14T19-22-42-679Z.yml)
~~~

The snapshot file contains the accessibility tree with element refs for the next command.

#### Key Features 

Token-efficient — concise CLI output avoids loading large tool schemas into the model context

Skill-based — agents discover capabilities through installable skills rather than verbose help text

Daemon architecture — persistent browser process means no startup cost per command

Ref-based — accessibility snapshots with element refs for deterministic interaction

Cross-browser — Chrome, Firefox, WebKit, and Edge support

Sessions — multiple isolated browser instances with separate state

#### Playwright CLI vs MCP 

Playwright CLI MCP Best for Coding agents (Claude Code, Copilot) working with large codebases Specialized agentic loops, exploratory automation How it works Agent runs shell commands LLM calls MCP tools with structured parameters Token cost Lower — concise CLI output, skills loaded on demand Higher — tool schemas + snapshots in context Default mode Headless Headed Setup npm install -g @playwright/cli JSON config in MCP client

#### All Commands 

Run playwright-cli --help for the built-in listing, or playwright-cli --help <command> for a
single command's arguments and options.

##### Core 

~~~
open [ url ] attach [ name ] close detach                      goto < url > type < text > click < target > [ button ] dblclick < target > [ button ] fill < target > < text > drag < start > < end > drop < target > hover < target > select < target > < val > upload < files .. . > check < target > uncheck < target > snapshot [ target ] find [ text ] eval < func > [ target ] dialog-accept [ prompt ] dialog-dismiss resize < w > < h > delete-data
~~~

##### Navigation 

~~~
go-back                     go-forward                  reload
~~~

##### Keyboard 

~~~
press < key > keydown < key > keyup < key >
~~~

##### Mouse 

~~~
mousemove < x > < y > mousedown [ button ] mouseup [ button ] mousewheel < dx > < dy >
~~~

##### Save as 

~~~
screenshot [ target ] pdf
~~~

##### Tabs 

~~~
tab-list                    tab-new [ url ] tab-close [ index ] tab-select < index >
~~~

##### Storage 

~~~
state-load < file > state-save [ file ] cookie-list                 cookie-get < name > cookie-set < name > < val > cookie-delete < name > cookie-clear localstorage-list           localstorage-get < key > localstorage-set < k > < v > localstorage-delete < key > localstorage-clear sessionstorage-list         sessionstorage-get < key > sessionstorage-set < k > < v > sessionstorage-delete < k > sessionstorage-clear
~~~

##### Network 

~~~
requests                    request < index > request-headers < index > request-body < index > response-headers < index > response-body < index > route < pattern > route-list                  unroute [ pattern ] network-state-set < state >
~~~

##### DevTools 

~~~
console [ min-level ] run-code [ code ] recording-start recording-stop              tracing-start               tracing-stop video-start [ file ] video-stop                  video-chapter < title > video-show-actions          video-hide-actions          show pause-at < location > resume                      step-over generate-locator < target > highlight [ target ]
~~~

##### Install 

~~~
install install-browser [ browser ]
~~~

##### Browser sessions 

~~~
-s = < name > < cmd > list                        close-all kill-all
~~~

##### Global options 

~~~
--help [ command ] --json --raw --version
~~~

## /agent-cli/installation

Fonte: https://playwright.dev/agent-cli/installation

### Installation

#### Prerequisites 

Node.js 20 or newer

A coding agent: Claude Code, GitHub Copilot, or similar

#### Global installation 

~~~
npm install -g @playwright/cli@latest playwright-cli --help
~~~

#### Using the version in your project 

If Playwright is already a dependency of the project, the CLI is available through it — no global
install needed:

~~~
npx --no-install playwright --version # check that a local Playwright exists npx playwright cli --help
~~~

Everywhere these docs write playwright-cli <command> , npx playwright cli <command> works the
same way.

#### Initializing a workspace 

~~~
playwright-cli install
~~~

This creates a .playwright directory in the current working directory, adds it to .gitignore ,
and downloads the configured browser if it is missing.

#### Installing skills 

Coding agents like Claude Code and GitHub Copilot use locally installed skills for richer context
about available commands and workflows:

~~~
playwright-cli install --skills # same as --skills=claude playwright-cli install --skills = claude # .claude/skills/playwright-cli playwright-cli install --skills = agents # .agents/skills/playwright-cli playwright-cli install --skills -g # install into the home directory
~~~

--global (alias -g ) installs the skill into ~/.claude/skills or ~/.agents/skills so it is
available in every project. It requires --skills and skips the workspace initialization.

See Skills for what the skill contains.

#### Installing browsers 

The CLI downloads a browser automatically on first use. To install explicitly:

~~~
playwright-cli install-browser # install the browsers this version needs playwright-cli install-browser firefox # install one specific browser playwright-cli install-browser --with-deps # install with system dependencies
~~~

##### Install options 

Flag Description --with-deps Install system dependencies (Linux) --dry-run Preview what would be installed --list List available browsers from all installations --force Force reinstall even if already present --only-shell Only install Chromium headless shell --no-shell Skip Chromium headless shell

#### Skills-less operation 

You can also point your agent at the CLI directly and let it discover commands on its own:

~~~
Test the "add todo" flow on https://demo.playwright.dev/todomvc using playwright-cli. Check playwright-cli --help for available commands.
~~~

#### Environment setup 

Configure your coding agent to use a specific session:

~~~
PLAYWRIGHT_CLI_SESSION = todo-app claude .
~~~

#### Next steps 

Quick Start — try the CLI hands-on

Snapshots — how element refs work

Command Reference — every command, grouped

Configuration — headless mode, browser selection, profiles

## /agent-cli/quick-start

Fonte: https://playwright.dev/agent-cli/quick-start

### Quick Start

#### Interactive demo 

Try asking your coding agent:

~~~
Use playwright skills to test https://demo.playwright.dev/todomvc/. Take screenshots for all successful and failing scenarios.
~~~

#### Manual walkthrough 

Run commands manually to see how the CLI works:

~~~
playwright-cli open https://demo.playwright.dev/todomvc/ --headed playwright-cli type "Buy groceries" playwright-cli press Enter playwright-cli type "Water flowers" playwright-cli press Enter playwright-cli check e21 playwright-cli screenshot playwright-cli close
~~~

#### Understanding the output 

After each command, the CLI outputs a snapshot of the current page state:

~~~
### Page - Page URL: https://demo.playwright.dev/todomvc/#/ - Page Title: React - TodoMVC ### Snapshot - [Snapshot](.playwright-cli/page-2026-02-14T19-22-42-679Z.yml)
~~~

The snapshot file contains the accessibility tree with element refs that can be used for subsequent commands.

#### Core workflow 

Every interaction follows this pattern:

Open — playwright-cli open <url> opens a URL

Snapshot — each command returns the accessibility tree with element refs

Interact — use refs to click, type, or fill

Re-snapshot — each action returns updated state with new refs

On a large page, find is cheaper than a full snapshot when you only need one element:

~~~
playwright-cli find "Sign in" playwright-cli find --regex "/sign (in|up)/i"
~~~

#### Getting help 

~~~
playwright-cli --help # all commands, grouped playwright-cli --help screenshot # arguments and options of one command
~~~

#### What's next 

See all Commands

Learn about Snapshots in detail

Set up Sessions for isolated browser instances

## /agent-cli/skills

Fonte: https://playwright.dev/agent-cli/skills

### Skills

Skills teach coding agents how to use playwright-cli effectively, providing structured reference documentation that agents can discover and use.

#### Installing skills 

~~~
playwright-cli install --skills # Claude Code layout (default) playwright-cli install --skills = agents # .agents/skills layout playwright-cli install --skills -g # install into the home directory
~~~

The skill is copied to .claude/skills/playwright-cli (or .agents/skills/playwright-cli ) in the
current workspace. With --global (alias -g ) it goes to ~/.claude/skills or ~/.agents/skills instead, making it available in every project.

#### What skills provide 

SKILL.md covers the command surface — core interactions, snapshots and refs, sessions, raw
output, and the open / attach parameters — and links to detailed reference guides for specific
tasks:

Running and Debugging Playwright tests — run, debug and manage Playwright test suites

Request mocking — intercept and mock network requests

Running Playwright code — execute arbitrary Playwright scripts with run-code

Browser session management — manage multiple browser sessions, attach and detach

Storage state (cookies, localStorage) — persist and restore browser state

Test generation — plan, generate and heal Playwright tests

Tracing — record and inspect execution traces

Video recording — capture browser session videos, including scripted hero videos

Inspecting element attributes — get element attributes not visible in snapshots

#### Skills-less operation 

You can use playwright-cli without installing skills. Point your agent at the CLI and let it discover commands:

~~~
Test the "add todo" flow on https://demo.playwright.dev/todomvc using playwright-cli. Check playwright-cli --help for available commands.
~~~

#### Supported agents 

Skills work with:

Claude Code

GitHub Copilot

Cursor

Any coding agent that supports locally installed skills

## /agent-cli/snapshots

Fonte: https://playwright.dev/agent-cli/snapshots

### Snapshots

After each command, playwright-cli outputs a snapshot of the current browser state — an accessibility tree with element refs for interaction.

#### Automatic snapshots 

Every command returns page info and a link to the snapshot file:

~~~
### Page - Page URL: https://demo.playwright.dev/todomvc/#/ - Page Title: React - TodoMVC ### Snapshot - [Snapshot](.playwright-cli/page-2026-02-14T19-22-42-679Z.yml)
~~~

The snapshot file contains the accessibility tree:

~~~
- heading "todos" [ level=1 ] - textbox "What needs to be done ? " [ ref=e5 ] - listitem : - checkbox "Toggle Todo" [ ref=e10 ] - text : "Buy groceries" - listitem : - checkbox "Toggle Todo" [ ref=e14 ] - text : "Water flowers" - contentinfo : - text : "2 items left" - link "All" [ ref=e20 ] - link "Active" [ ref=e21 ] - link "Completed" [ ref=e22 ]
~~~

#### Element refs 

Each interactive element gets a unique ref (e.g., e5 , e10 ). Refs are stable within a single snapshot but invalidated when the page changes — always re-snapshot after navigation.

Property Detail Format e followed by a number (e.g., e1 , e15 , e203 ) Scope Unique within a single snapshot Lifetime Valid until the next page change Assignment Only interactive elements get refs (buttons, links, inputs, etc.)

#### On-demand snapshots 

All of these options can be combined.

~~~
playwright-cli snapshot # full page, timestamped filename playwright-cli snapshot --filename = after.yaml # custom filename playwright-cli snapshot "#main" # scope to CSS selector playwright-cli snapshot e34 # scope to element ref playwright-cli snapshot --depth = 4 # limit tree depth playwright-cli snapshot --boxes # include bounding boxes
~~~

--boxes appends [box=x,y,width,height] to each element. Coordinates are viewport-relative CSS
pixels, as returned by Element.getBoundingClientRect() — useful as input for coordinate-based interaction .

A common pattern on a deep page is to take a shallow snapshot first, then a partial one of the
interesting subtree:

~~~
playwright-cli snapshot --depth = 4 playwright-cli snapshot e34
~~~

#### Searching a snapshot 

On a large page, find is much cheaper than capturing the whole tree. It returns the matching
nodes with three lines of context around each match — like grep -C — under their path from the
root of the tree.

~~~
# case-insensitive substring match playwright-cli find "Add to cart" # regular expression, case-sensitive by default playwright-cli find --regex " \\ $[0-9]+ \\ .[0-9]{2}" # wrap the pattern in slashes to add flags playwright-cli find --regex "/sign (in|up)/i"
~~~

Pass either a text argument or --regex , not both.

#### Using refs 

~~~
playwright-cli click e10 # check the checkbox playwright-cli fill e5 "Walk the dog" # type into textbox playwright-cli hover e20 # hover over "All" link
~~~

#### Using selectors 

CSS selectors and Playwright locators work as alternatives to refs:

~~~
# CSS selectors playwright-cli click "#main > button.submit" playwright-cli click "[data-testid='submit']" # Playwright locators playwright-cli click "getByRole('button', { name: 'Submit' })" playwright-cli click "getByTestId('submit-button')" playwright-cli click "getByText('Login')"
~~~

#### Raw output 

--raw is a global option that strips the page status, generated code, and snapshot sections,
leaving only the result value. It is what makes the output pipeable:

~~~
playwright-cli --raw snapshot > before.yml playwright-cli click e5 playwright-cli --raw snapshot > after.yml diff before.yml after.yml
~~~

#### Best practices 

Use refs, not selectors — refs from snapshots are more reliable than CSS selectors because they point to the exact element the agent just saw

Re-snapshot after navigation — refs are invalidated when the page changes

Search instead of capturing — use find when you only need to locate one element

Limit depth — use --depth on complex pages to reduce output size

Scope to elements — snapshot a specific section instead of the whole page

Name snapshot files — use --filename when the snapshot is part of a workflow result

Check for dialogs — if a command reports a dialog is open, handle it before proceeding with other actions

## /agent-cli/capabilities

Fonte: https://playwright.dev/agent-cli/capabilities

### Command Reference

Every command below is always available — unlike MCP , the CLI has no capability
gating. The groups match the ones printed by playwright-cli --help ; use playwright-cli --help <command> for the exact arguments and options of a single command.

Arguments in <angle brackets> are required, arguments in [square brackets] are optional.

#### Core 

Command Description open [url] Open the browser, optionally navigating to a URL attach [name] Attach to a running Playwright browser close Close the browser detach Detach from an attached browser, leaving it running goto <url> Navigate to a URL type <text> Type text into the focused editable element click <target> [button] Click an element dblclick <target> [button] Double-click an element fill <target> <text> Fill text into an editable element drag <startTarget> <endTarget> Drag and drop between two elements drop <target> Drop files or data onto an element from outside the page hover <target> Hover over an element select <target> <val> Select an option in a dropdown upload <files...> Upload one or more files check <target> / uncheck <target> Check or uncheck a checkbox or radio button snapshot [target] Capture a page snapshot to obtain element refs find [text] Search the page snapshot, returning matches with context eval <func> [target] Evaluate JavaScript on the page or an element dialog-accept [prompt] / dialog-dismiss Handle a dialog resize <w> <h> Resize the browser window delete-data Delete the session's user data

See Interaction , Navigation and Dialogs .

#### Navigation 

Command Description go-back Go back to the previous page go-forward Go forward to the next page reload Reload the current page

#### Keyboard 

Command Description press <key> Press a key, e.g. Enter or ArrowLeft keydown <key> / keyup <key> Press a key down or release it

#### Mouse 

Coordinate-based interaction using pixel positions from screenshots. Useful for canvas apps, maps,
and custom widgets without accessible elements.

Command Description mousemove <x> <y> Move the mouse to coordinates mousedown [button] / mouseup [button] Press or release a mouse button mousewheel <dx> <dy> Scroll with the mouse wheel

See Vision Mode .

#### Save as 

Command Description screenshot [target] Screenshot of the page or an element pdf Save the page as PDF

See Screenshots & PDF .

#### Tabs 

Command Description tab-list List all tabs tab-new [url] Create a new tab tab-close [index] Close a tab (the current one if no index) tab-select <index> Switch to a tab

See Tabs .

#### Storage 

Command Description state-save [filename] / state-load <filename> Save or restore browser storage state cookie-list , cookie-get , cookie-set , cookie-delete , cookie-clear Manage cookies localstorage-list/get/set/delete/clear Manage localStorage sessionstorage-list/get/set/delete/clear Manage sessionStorage

See Storage & Authentication .

#### Network 

Command Description requests List network requests, numbered for use with request request <index> Full details of a single request request-headers <index> / request-body <index> One part of the request response-headers <index> / response-body <index> One part of the response route <pattern> Mock requests matching a URL pattern route-list List active routes unroute [pattern] Remove matching routes, or all of them network-state-set <state> Set the browser online or offline

See Network & Mocking .

#### DevTools 

Command Description console [min-level] List console messages run-code [code] Run a Playwright code snippet recording-start / recording-stop Record user actions and print them as Playwright code tracing-start / tracing-stop Record an execution trace video-start [filename] / video-stop Record a video video-chapter <title> Add a chapter marker to the video video-show-actions / video-hide-actions Annotate actions in the recorded video show Open the Playwright dashboard pause-at <location> , resume , step-over Control a paused test generate-locator <target> Generate a Playwright locator for an element highlight [target] Show or hide a highlight overlay on the page

See Console & Eval , Codegen & Highlighting , Tracing , Video Recording and Test Debugging .

#### Install 

Command Description install Initialize the workspace, optionally installing skills install-browser [browser] Install a browser

See Installation .

#### Browser sessions 

Command Description list List browser sessions close-all Close all browser sessions kill-all Forcefully kill stale or zombie browser processes

See Sessions & Dashboard .

#### Global options 

These apply to every command and can be placed anywhere on the command line.

Option Description -s=<name> , --session=<name> Run against a named browser session --raw Print only the result value, without page status, generated code, or snapshot --json Wrap the whole reply as JSON --help [command] Print help --version Print the version

~~~
# pipe a value straight into another tool playwright-cli --raw eval "JSON.stringify(performance.timing)" | jq '.loadEventEnd - .navigationStart' playwright-cli --raw snapshot > before.yml # structured output for scripting playwright-cli list --json
~~~

## /agent-cli/vision-mode

Fonte: https://playwright.dev/agent-cli/vision-mode

### Vision Mode

By default, you interact with page elements using refs from accessibility snapshots. For elements not exposed in the accessibility tree — canvas apps, maps, custom widgets — use coordinate-based mouse commands with screenshots as your visual reference.

#### Commands 

Command Description mousemove <x> <y> Move mouse to pixel coordinates mousedown [button] Press mouse button (left, right, middle) mouseup [button] Release mouse button mousewheel <dx> <dy> Scroll (dx=horizontal, dy=vertical) screenshot Capture viewport for coordinate reference snapshot --boxes Snapshot with each element's bounding box

Coordinates are viewport-relative CSS pixels. screenshot --hires captures device pixels instead,
which accounts for the device pixel ratio — remember that its pixel coordinates are then not the
ones the mouse commands expect.

#### Getting coordinates without guessing 

When an element is in the accessibility tree but you need its position — to drag it, or to draw a
callout over it — snapshot --boxes is more reliable than reading a screenshot:

~~~
$ playwright-cli snapshot --boxes # - button "Zoom in" [ref=e12] [box=1180,64,32,32] $ playwright-cli mousemove 1196 80
~~~

#### Workflow: interacting with a canvas app 

~~~
# Take a screenshot to see the canvas playwright-cli screenshot --filename = canvas.png # Agent identifies coordinates from the screenshot # Click at position (150, 300) playwright-cli mousemove 150 300 playwright-cli mousedown playwright-cli mouseup # Drag from (100, 200) to (400, 200) playwright-cli mousemove 100 200 playwright-cli mousedown playwright-cli mousemove 400 200 playwright-cli mouseup # Verify the result playwright-cli screenshot --filename = after-drag.png
~~~

#### Workflow: clicking an icon without accessible name 

~~~
# Snapshot doesn't show the gear icon playwright-cli snapshot # (no gear icon in output) # Take a screenshot — agent sees gear icon at approximately (850, 45) playwright-cli screenshot # Click it playwright-cli mousemove 850 45 playwright-cli mousedown playwright-cli mouseup # Settings panel opens with proper accessibility playwright-cli snapshot # - heading "Settings" [level=2] # - textbox "Display name" [ref=e12] # Now use refs for the rest playwright-cli fill e12 "New Name"
~~~

#### When to use vision mode 

Scenario Approach Standard web pages Use refs from snapshots (default) Canvas / WebGL apps Vision mode with screenshots Map interactions Vision mode for pan/zoom Image editors Vision mode for drawing Charts / graphs Vision mode to click data points Custom widgets without ARIA Vision mode as fallback

For most web applications, the default snapshot-based approach is more reliable and token-efficient . Use vision mode only when the accessibility tree doesn't cover your use case.

## /agent-cli/commands/navigation

Fonte: https://playwright.dev/agent-cli/commands/navigation

### Navigation

#### Commands 

Command Description open [url] Open browser, optionally navigate to URL goto <url> Navigate to a URL go-back Go back to the previous page go-forward Go forward to the next page reload Reload the current page close Close the browser detach Detach from an attached browser, leaving it running

#### Opening a browser 

~~~
# Open browser without navigating playwright-cli open # Open and navigate playwright-cli open https://example.com # With options playwright-cli open https://example.com --headed playwright-cli open https://example.com --browser = firefox playwright-cli open https://example.com --persistent playwright-cli open https://example.com --mobile playwright-cli open https://example.com --device = "iPhone 15" playwright-cli open https://example.com --config = cli.config.json
~~~

open closes any browser already running under the same session name, then starts a fresh one. See Configuration for the full list of options.

#### Navigating 

~~~
$ playwright-cli goto https://demo.playwright.dev/todomvc ### Page - Page URL: https://demo.playwright.dev/todomvc/ #/ - Page Title: React - TodoMVC ### Snapshot - [ Snapshot ] ( .playwright-cli/page-2026-02-14T19-22-42-679Z.yml )
~~~

#### History navigation 

~~~
$ playwright-cli goto https://example.com/page1 $ playwright-cli goto https://example.com/page2 $ playwright-cli go-back # Now at page1 $ playwright-cli go-forward # Now at page2 $ playwright-cli reload # page2 reloaded
~~~

#### Closing 

~~~
playwright-cli close # close this session's browser playwright-cli -s = name close # close a named session's browser playwright-cli close-all # close every browser session playwright-cli kill-all # force kill stale browser processes
~~~

For a session created with attach , use detach instead — it ends the session
without closing the browser you attached to.

#### Workflow: navigation with history 

~~~
$ playwright-cli open https://demo.playwright.dev/todomvc $ playwright-cli fill e5 "Buy groceries" --submit $ playwright-cli goto https://example.com $ playwright-cli go-back $ playwright-cli snapshot # - heading "todos" [level=1] # - textbox "What needs to be done?" [ref=e5] # - listitem: #   - checkbox "Toggle Todo" [ref=e10] #   - text: "Buy groceries"
~~~

## /agent-cli/commands/interaction

Fonte: https://playwright.dev/agent-cli/commands/interaction

### Interaction

#### Commands 

Command Description click <target> [button] Click an element ( left , right , or middle ) dblclick <target> [button] Double-click an element fill <target> <text> Clear and fill text into an input type <text> Type text into the focused element select <target> <value> Select a dropdown option check <target> / uncheck <target> Check or uncheck a checkbox or radio button hover <target> Hover over an element drag <startTarget> <endTarget> Drag and drop between two elements drop <target> Drop files or data onto an element from outside the page upload <files...> Upload one or more files resize <width> <height> Resize the browser window

#### Targeting elements 

##### Refs from snapshots (recommended) 

~~~
playwright-cli snapshot # get element refs playwright-cli click e15 # click by ref playwright-cli fill e3 "hello" # fill by ref
~~~

On a large page, find locates an element without capturing the whole tree:

~~~
playwright-cli find "Add to cart" # - button "Add to cart" [ref=e42] playwright-cli click e42
~~~

##### CSS selectors 

~~~
playwright-cli click "#main > button.submit" playwright-cli click "[data-testid='submit']" playwright-cli fill "#email" "test@example.com"
~~~

##### Playwright locators 

~~~
playwright-cli click "getByRole('button', { name: 'Submit' })" playwright-cli click "getByTestId('submit-button')" playwright-cli click "getByText('Login')" playwright-cli fill "getByLabel('Email')" "test@example.com"
~~~

#### Clicking 

~~~
playwright-cli click e15 # left click playwright-cli click e15 right # right click (context menu) playwright-cli click e15 middle # middle click playwright-cli dblclick e15 # double click # hold modifier keys: Alt, Control, ControlOrMeta, Meta, Shift playwright-cli click e15 --modifiers = Shift playwright-cli click e15 --modifiers = ControlOrMeta --modifiers = Shift
~~~

--modifiers is repeatable — pass it once per key.

#### Form interaction 

~~~
# Fill a text field playwright-cli fill e3 "test@example.com" # Fill and submit (presses Enter afterwards) playwright-cli fill e3 "search query" --submit # Type into whatever is focused, optionally submitting playwright-cli type "search query" playwright-cli type "search query" --submit # Select from dropdown playwright-cli select e7 "United States" # Checkboxes playwright-cli check e10 # check playwright-cli uncheck e10 # uncheck # File upload through a file input or file chooser playwright-cli upload /path/to/file.pdf playwright-cli upload /path/to/a.pdf /path/to/b.pdf # Resize browser window playwright-cli resize 375 812 # mobile viewport playwright-cli resize 1920 1080 # desktop
~~~

#### Drag and drop 

drag moves one element in the page onto another. drop simulates a drop that originates outside the page — a file dragged from the desktop, or text dragged from another app.

~~~
# reorder items within the page playwright-cli drag e2 e8 # drop files onto a dropzone playwright-cli drop e4 --path = /abs/path/to/image.png playwright-cli drop e4 --path = /abs/path/a.png --path = /abs/path/b.png # drop typed data playwright-cli drop e4 --data = "text/plain=hello world" playwright-cli drop e4 --data = 'application/json={"id":1}'
~~~

Both --path and --data are repeatable. Paths must be absolute; --data entries use mime/type=value format.

#### Workflow: login form 

~~~
$ playwright-cli snapshot # - textbox "Email" [ref=e3] # - textbox "Password" [ref=e5] # - checkbox "Remember me" [ref=e7] # - button "Sign in" [ref=e9] $ playwright-cli fill e3 "alice@example.com" $ playwright-cli fill e5 "s3cureP@ss!" $ playwright-cli check e7 $ playwright-cli click e9 $ playwright-cli snapshot # - heading "Welcome back, Alice!" [level=1]
~~~

## /agent-cli/commands/keyboard-mouse

Fonte: https://playwright.dev/agent-cli/commands/keyboard-mouse

### Keyboard & Mouse

#### Keyboard 

Command Description press <key> Press a key (e.g., Enter , ArrowLeft , a ) keydown <key> Press key down keyup <key> Release key type <text> Type text key by key into the focused element

##### Common keys 

Enter , Tab , Escape , Backspace , Delete , Space , ArrowUp , ArrowDown , ArrowLeft , ArrowRight , Home , End , PageUp , PageDown

##### Key combinations 

~~~
playwright-cli press Control+a # select all playwright-cli press Control+c # copy playwright-cli press Control+v # paste playwright-cli press Shift+Tab # focus previous playwright-cli press Alt+Enter # alt+enter
~~~

keydown / keyup hold a modifier across several commands, which press cannot do:

~~~
playwright-cli keydown Shift playwright-cli click e5 playwright-cli click e9 # extends the selection playwright-cli keyup Shift
~~~

To hold modifiers for a single click, click --modifiers is simpler — see Interaction .

##### Keyboard navigation 

~~~
playwright-cli press Tab # next field playwright-cli press Tab # next field playwright-cli press ArrowDown # navigate dropdown playwright-cli press ArrowDown playwright-cli press Enter # select option
~~~

#### Mouse 

Command Description mousemove <x> <y> Move mouse to coordinates mousedown [button] Press mouse button (left, right, middle) mouseup [button] Release mouse button mousewheel <dx> <dy> Scroll (dx=horizontal, dy=vertical)

Coordinates are viewport-relative CSS pixels. snapshot --boxes reports each element's box in the
same coordinate space, which beats reading positions off a screenshot.

~~~
# Click at coordinates playwright-cli mousemove 100 200 playwright-cli mousedown playwright-cli mouseup # Right-click playwright-cli mousemove 300 400 playwright-cli mousedown right playwright-cli mouseup right # Scroll down 500 pixels playwright-cli mousewheel 0 500 # Scroll right 200 pixels playwright-cli mousewheel 200 0
~~~

##### When to use mouse commands 

Scenario Recommended approach Clicking a button, link, or form element click , fill , and other ref-based commands Canvas-based apps (drawing, maps) Mouse commands with coordinates Custom UI controls without accessibility Mouse commands with coordinates Drag interactions on pixel-precise targets Mouse commands with coordinates

For most web applications, refs from accessibility snapshots are more reliable than coordinates. Use mouse commands only when the accessibility tree doesn't expose the elements you need.

## /agent-cli/commands/tabs

Fonte: https://playwright.dev/agent-cli/commands/tabs

### Tabs

Command Description tab-list List all open tabs tab-new [url] Open a new tab tab-select <index> Switch to tab by index tab-close [index] Close a tab

#### Listing tabs 

~~~
$ playwright-cli tab-list ### Open tabs - 0 : ( current ) [ React - TodoMVC ] ( https://demo.playwright.dev/todomvc/ ) - 1 : [ Example Domain ] ( https://example.com/ ) - 2 : [ Google ] ( https://google.com/ )
~~~

The Open tabs section is also included automatically in any command's output whenever more than
one tab is open, or whenever the set of tabs changes.

#### Creating tabs 

~~~
playwright-cli tab-new # blank tab playwright-cli tab-new https://example.com # navigate immediately
~~~

#### Switching tabs 

~~~
playwright-cli tab-select 1 # switch to second tab playwright-cli tab-select 0 # switch back to first
~~~

#### Closing tabs 

~~~
playwright-cli tab-close # close current tab playwright-cli tab-close 2 # close specific tab
~~~

#### Workflow: comparing pages 

~~~
playwright-cli open https://staging.example.com playwright-cli snapshot --filename = staging.yaml playwright-cli tab-new https://example.com playwright-cli snapshot --filename = production.yaml # Agent compares the two snapshots
~~~

## /agent-cli/commands/dialogs

Fonte: https://playwright.dev/agent-cli/commands/dialogs

### Dialogs

Handle browser dialogs (alert, confirm, prompt) that block page interaction.

#### Commands 

Command Description dialog-accept [prompt] Accept a dialog, optionally providing prompt text dialog-dismiss Dismiss (cancel) a dialog

#### How a dialog is reported 

While a dialog is open, every command reports it under a Modal state section and tells you which
command clears it:

~~~
### Modal state - ["confirm" dialog with message "Are you sure you want to delete this?"]: can be handled by dialog-accept or dialog-dismiss
~~~

Nothing else can proceed until it is handled.

#### Alert dialogs 

~~~
$ playwright-cli click e5 ### Modal state - [ "alert" dialog with message "Item has been deleted." ] : can be handled by dialog-accept or dialog-dismiss $ playwright-cli dialog-accept
~~~

#### Confirm dialogs 

~~~
$ playwright-cli click e10 ### Modal state - [ "confirm" dialog with message "Are you sure you want to delete this?" ] : can be handled by dialog-accept or dialog-dismiss # Accept (OK) $ playwright-cli dialog-accept # Or dismiss (Cancel) $ playwright-cli dialog-dismiss
~~~

#### Prompt dialogs 

~~~
$ playwright-cli click e8 ### Modal state - [ "prompt" dialog with message "Enter your name:" ] : can be handled by dialog-accept or dialog-dismiss # Accept with text $ playwright-cli dialog-accept "Alice" # Or dismiss (cancels the prompt) $ playwright-cli dialog-dismiss
~~~

#### File choosers 

A file chooser is reported the same way, and is cleared with upload rather than the dialog commands:

~~~
### Modal state - [File chooser]: can be handled by upload
~~~

~~~
playwright-cli upload /abs/path/to/document.pdf
~~~

#### Workflow 

~~~
$ playwright-cli click e12 ### Modal state - [ "confirm" dialog with message "Discard unsaved changes?" ] : can be handled by dialog-accept or dialog-dismiss $ playwright-cli dialog-accept $ playwright-cli snapshot # Page now shows updated state after dialog was accepted
~~~

## /agent-cli/commands/network-routing

Fonte: https://playwright.dev/agent-cli/commands/network-routing

### Network & Mocking

Inspect network traffic, mock API responses, and test offline behavior.

#### Inspect network requests 

requests prints a numbered list of the requests made since the page loaded. Static resources that
succeeded (images, fonts, stylesheets, scripts) are hidden by default to keep the list short.

~~~
playwright-cli requests # fetch/XHR and anything that failed playwright-cli requests --static # include successful static resources playwright-cli requests --filter = "/api/.*" # only URLs matching this regexp playwright-cli requests --clear # clear the log
~~~

~~~
$ playwright-cli requests --filter = "/api/" # 1. [GET] https://api.example.com/users => [200] OK # 2. [POST] https://api.example.com/users/create => [201] Created # 3. [GET] https://api.example.com/prefs => [FAILED] net::ERR_ABORTED # # Note: 14 static requests not shown, run with --static option to see them.
~~~

#### Inspect a single request 

Use the number from requests :

Command Description request <index> Full details — request headers and body, response headers and body request-headers <index> Request headers only request-body <index> Request body only response-headers <index> Response headers only response-body <index> Response body only

~~~
playwright-cli request 2 playwright-cli response-body 2 playwright-cli response-body 2 --filename = users.json
~~~

All five accept --filename to write the result to a file instead of returning it as text. response-body inlines textual bodies and saves binary ones to a file, printing the path.

#### Mock API responses 

~~~
playwright-cli route < pattern > [ options ]
~~~

Option Description --status=<code> HTTP status code (default: 200) --body=<text> Response body (text or JSON string) --content-type=<type> Content-Type header of the mocked response --header="<name>: <value>" Header to add to the outgoing request (repeatable) --remove-header=<names> Comma-separated header names to strip from the request

A route either fulfills or rewrites . Passing --body or --status fulfills the request
with a mock response and the page never reaches the network. Passing only --header / --remove-header lets the request continue to the real server with modified headers.

##### Mock an API endpoint 

~~~
playwright-cli route "**/api/users" \ --body = '[{"name":"Alice"},{"name":"Bob"}]' \ --content-type = application/json
~~~

##### Test error handling 

~~~
playwright-cli route "**/api/data" --status = 500 playwright-cli route "**/api/data" --status = 503
~~~

##### Block resources 

~~~
playwright-cli route "**/*.jpg" --status = 404 playwright-cli route "**/analytics/**" --status = 204
~~~

##### Rewrite request headers 

~~~
# strip credentials from every request playwright-cli route "**/*" --remove-header = cookie,authorization # add a header to API calls playwright-cli route "**/api/**" --header = "X-Debug: 1"
~~~

#### Manage routes 

~~~
playwright-cli route-list # list active routes playwright-cli unroute "**/api/users" # remove specific route playwright-cli unroute # remove all routes
~~~

#### URL patterns 

~~~
**/api/users           - match this path on any origin **/api/*/details       - wildcard segment **/*.{png,jpg,jpeg}    - match file extensions **/search?q=*          - match query parameters
~~~

#### Conditional mocking with code 

For complex scenarios -- delays, conditional responses, or request body inspection -- use run-code :

~~~
playwright-cli run-code "async (page) => { await page.route('**/api/users', async route => { const body = route.request().postDataJSON(); if (body.role === 'admin') { await route.fulfill({ body: JSON.stringify({ permissions: ['read', 'write', 'delete'] }) }); } else { await route.fulfill({ body: JSON.stringify({ permissions: ['read'] }) }); } }); }"
~~~

#### Workflow: testing error handling 

~~~
# 1. Mock the API to return 503 playwright-cli route "**/api/users" --status = 503 # 2. Reload to trigger the error playwright-cli reload # 3. Verify the error page playwright-cli snapshot # - heading "Something went wrong" [level=1] # - button "Retry" [ref=e5] # 4. Screenshot the error state playwright-cli screenshot --filename = error-state.png # 5. Remove mock and retry playwright-cli unroute playwright-cli click e5 playwright-cli snapshot # - heading "Users" [level=1]
~~~

#### Test offline mode 

~~~
playwright-cli network-state-set offline # go offline playwright-cli reload # page shows offline state playwright-cli snapshot # - heading "No internet connection" [level=1] playwright-cli network-state-set online # restore connection playwright-cli reload # page loads normally
~~~

## /agent-cli/commands/storage

Fonte: https://playwright.dev/agent-cli/commands/storage

### Storage & Authentication

Manage cookies, localStorage, sessionStorage, and save/restore full browser state for authentication persistence.

#### Storage state (cookies + localStorage) 

Save and restore the full browser state (cookies + localStorage) in a single file. This is the primary way to persist authentication across sessions.

~~~
playwright-cli state-save # save to storage-state-{timestamp}.json playwright-cli state-save auth.json # save to a named file playwright-cli state-load auth.json # restore from file
~~~

The file holds the cookies plus the localStorage of every origin the browser visited. Never commit these files — they carry live authentication tokens.

##### Workflow: save login, skip it next time 

~~~
# Login once playwright-cli open https://app.example.com/login playwright-cli fill e3 "user@example.com" playwright-cli fill e5 "password123" playwright-cli click e7 # Save authenticated state playwright-cli state-save auth.json # Later, skip login entirely playwright-cli state-load auth.json playwright-cli goto https://app.example.com/dashboard # Already logged in!
~~~

#### Cookies 

Command Description cookie-list [--domain] [--path] List cookies (optionally filtered by domain or path) cookie-get <name> Get a specific cookie cookie-set <name> <value> [options] Set a cookie cookie-delete <name> Delete a cookie cookie-clear Clear all cookies

##### cookie-set options 

Option Description --domain=<domain> Cookie domain --path=<path> Cookie path (default: / ) --expires=<timestamp> Expiration as Unix timestamp --httpOnly HTTP-only flag --secure Secure flag --sameSite=<value> Strict , Lax , or None

~~~
$ playwright-cli cookie-list # Name          Value       Domain            HttpOnly  Secure  Expires # session_id    abc123      .example.com      true      true    2024-12-31 # theme         dark        .example.com      false     false   Session $ playwright-cli cookie-list --domain = .github.com $ playwright-cli cookie-get session_id $ playwright-cli cookie-set theme light $ playwright-cli cookie-set session abc123 --domain = .example.com --secure --httpOnly $ playwright-cli cookie-set remember_me token123 --expires = 1893456000 --sameSite = Lax $ playwright-cli cookie-delete session_id $ playwright-cli cookie-clear
~~~

##### Workflow: test logout by clearing cookies 

~~~
playwright-cli cookie-clear playwright-cli reload playwright-cli snapshot # - heading "Sign in" [level=1] # - textbox "Email" [ref=e3]
~~~

#### localStorage 

Command Description localstorage-list List all key-value pairs localstorage-get <key> Get a value by key localstorage-set <key> <value> Set a value localstorage-delete <key> Delete a key localstorage-clear Clear all

~~~
$ playwright-cli localstorage-list # Key                Value # user_preferences   {"theme":"dark","lang":"en"} # onboarding_done    true $ playwright-cli localstorage-get user_preferences # {"theme":"dark","lang":"en"} $ playwright-cli localstorage-set onboarding_done "false" $ playwright-cli reload # Onboarding wizard appears
~~~

#### sessionStorage 

Same commands with sessionstorage- prefix. Data is cleared when the tab closes.

~~~
playwright-cli sessionstorage-list playwright-cli sessionstorage-get < key > playwright-cli sessionstorage-set < key > < value > playwright-cli sessionstorage-delete < key > playwright-cli sessionstorage-clear
~~~

#### Bulk operations 

The single-key commands cover the common cases. For anything bulkier — adding several cookies at
once, or writing a batch of localStorage keys — use run-code :

~~~
playwright-cli run-code "async page => { await page.context().addCookies([ { name: 'session_id', value: 'sess_abc123', domain: 'example.com', path: '/', httpOnly: true }, { name: 'preferences', value: JSON.stringify({ theme: 'dark' }), domain: 'example.com', path: '/' } ]); }"
~~~

IndexedDB has no dedicated commands; reach for run-code there too:

~~~
playwright-cli run-code "async page => page.evaluate (( ) = > indexedDB.databases ( )) "
~~~

## /agent-cli/commands/console-eval

Fonte: https://playwright.dev/agent-cli/commands/console-eval

### Console & Eval

#### Console messages 

~~~
playwright-cli console # all messages (info and above) playwright-cli console error # errors only playwright-cli console warning # warnings and errors playwright-cli console debug # everything playwright-cli console --clear # clear the message buffer
~~~

Each level includes the messages of more severe levels; the default is info . The output starts
with a count line, so you can tell at a glance whether a page is clean:

~~~
$ playwright-cli console error # Total messages: 37 (Errors: 2, Warnings: 5) # Returning 2 messages for level "error" # # [ERROR] Uncaught TypeError: Cannot read property 'map' of undefined @ app.js:42 # [ERROR] Failed to load resource: 404 (Not Found) @ /api/users
~~~

##### Workflow: debugging a broken page 

~~~
# Check the console for errors playwright-cli console error # [ERROR] Failed to fetch: GET https://api.example.com/data 404 # Now you know the API endpoint is returning 404 # Mock the route or investigate further playwright-cli route "**/api/data" \ --body = '{"items":[]}' --content-type = application/json playwright-cli reload
~~~

#### JavaScript evaluation 

~~~
playwright-cli eval < func > [ target ]
~~~

The argument is a function — () => { ... } for the page, element => { ... } when a target is
given. Pass --filename to write the result to a file instead of returning it inline.

##### Page-level evaluation 

~~~
$ playwright-cli eval "() => document.title" # React - TodoMVC $ playwright-cli eval "() => window.innerWidth + 'x' + window.innerHeight" # 1280x720 $ playwright-cli eval "() => JSON.stringify([...document.querySelectorAll('a')].map(a => a.href))" \ --filename = links.json
~~~

##### Element evaluation 

eval is the way to read the attributes a snapshot doesn't show — id , class , data-* ,
computed styles:

~~~
$ playwright-cli eval "el => el.id" e15 # item-42 $ playwright-cli eval "el => el.getAttribute('data-testid')" e15 # todo-item $ playwright-cli eval "el => getComputedStyle(el).color" e5 # rgb(255, 0, 0)
~~~

##### Piping results 

--raw strips the page status and snapshot, leaving only the value:

~~~
playwright-cli --raw eval "JSON.stringify(performance.timing)" | jq '.loadEventEnd - .navigationStart'
~~~

#### Running Playwright code 

Execute arbitrary Playwright scripts with full API access:

~~~
playwright-cli run-code < code > playwright-cli run-code --filename = script.js
~~~

The code must be a single function expression — it is wrapped in (...) and evaluated, so import / require are not available. It receives the current page , and whatever it returns is
printed.

##### Set geolocation 

~~~
playwright-cli run-code "async (page) => { await page.context().grantPermissions(['geolocation']); await page.context().setGeolocation({latitude: 37.77, longitude: -122.42}); }"
~~~

##### Wait for a specific condition 

~~~
playwright-cli run-code "async (page) => { await page.waitForSelector('.data-loaded'); return 'Data loaded successfully'; }"
~~~

##### Emulate media 

~~~
playwright-cli run-code "async (page) => page.emulateMedia({ colorScheme: 'dark' })"
~~~

##### Work inside an iframe 

~~~
playwright-cli run-code "async (page) => { const frame = page.locator('iframe#checkout').contentFrame(); await frame.getByRole('button', { name: 'Pay' }).click(); }"
~~~

##### Scrape structured data 

~~~
playwright-cli run-code "async (page) => { const items = await page. $$ eval('.product', els => els.map(el => ({ name: el.querySelector('.name').textContent, price: el.querySelector('.price').textContent })) ); return JSON.stringify(items, null, 2); }"
~~~

## /agent-cli/commands/screenshots-pdf

Fonte: https://playwright.dev/agent-cli/commands/screenshots-pdf

### Screenshots & PDF

#### Screenshots 

Command Description screenshot Screenshot of the viewport screenshot [target] Screenshot of a specific element screenshot --filename=<f> Save with a custom filename screenshot --type=<png|jpeg|webp> Image format screenshot --full-page Full scrollable page instead of the viewport screenshot --hires Capture device pixels instead of CSS pixels

Without --filename , the file is named page-{timestamp}.{png|jpeg|webp} in the output directory.
The format is inferred from the filename extension when --type is not given, and defaults to PNG.

~~~
$ playwright-cli screenshot # Screenshot saved to .playwright-cli/page-2026-03-15T10-22-01-118Z.png $ playwright-cli screenshot e15 # Screenshot of element e15 $ playwright-cli screenshot --filename = login-page.png $ playwright-cli screenshot --full-page --filename = full-page.png $ playwright-cli screenshot --filename = preview.jpeg $ playwright-cli screenshot --hires --filename = retina.png
~~~

--hires accounts for the device pixel ratio, which makes text legible in a captured design
review — but its pixel coordinates no longer line up with the CSS-pixel coordinates that mouse commands take.

#### PDF export 

~~~
playwright-cli pdf # save as page-{timestamp}.pdf playwright-cli pdf --filename = page.pdf # save with custom name
~~~

#### When to use screenshots 

Screenshots complement accessibility snapshots:

Use case Best tool Interacting with elements Accessibility snapshot (refs) Verifying visual layout Screenshot Canvas/chart content Screenshot Documenting a bug Screenshot Understanding page structure Accessibility snapshot Reading text content Accessibility snapshot

#### Snapshots 

For accessibility tree output (not a visual capture):

~~~
playwright-cli snapshot # full page snapshot playwright-cli snapshot --filename = f # custom filename playwright-cli snapshot [ target ] # element snapshot playwright-cli snapshot --depth = N # limit depth playwright-cli snapshot --boxes # include bounding boxes playwright-cli find "text" # search instead of capturing
~~~

See Snapshots for details on the format and usage.

## /agent-cli/commands/codegen

Fonte: https://playwright.dev/agent-cli/commands/codegen

### Codegen & Highlighting

Every playwright-cli action prints the Playwright code it just ran. That generated code is the raw
material for tests — this page covers it, plus the commands that support authoring: recording a
flow the user performs by hand, turning a ref into a locator, and highlighting elements on the page.

#### Generated code 

~~~
$ playwright-cli fill e1 "user@example.com" ### Ran Playwright code await page.getByRole ( 'textbox' , { name: 'Email' } ) .fill ( 'user@example.com' ) ; ### Page - Page URL: https://example.com/login .. . $ playwright-cli click e3 ### Ran Playwright code await page.getByRole ( 'button' , { name: 'Sign In' } ) .click ( ) ;
~~~

Collect those lines into a test and add the assertions:

~~~
import { test , expect } from '@playwright/test' ; test ( 'login flow' , async ( { page } ) => { await page . goto ( 'https://example.com/login' ) ; await page . getByRole ( 'textbox' , { name : 'Email' } ) . fill ( 'user@example.com' ) ; await page . getByRole ( 'textbox' , { name : 'Password' } ) . fill ( 'password123' ) ; await page . getByRole ( 'button' , { name : 'Sign In' } ) . click ( ) ; await expect ( page ) . toHaveURL ( / . * dashboard / ) ; } ) ;
~~~

The generated code prefers role-based locators, which survive markup changes far better than CSS
selectors. Set codegen in the config file to emit python , java or csharp instead of TypeScript, or none to suppress the code section entirely.

#### Recording user actions 

When the flow is easier to demonstrate than to describe — a drag interaction, a canvas gesture, a
login with a hardware key — hand the browser to the user and record what they do.

~~~
playwright-cli open https://example.com --headed playwright-cli recording-start # the user performs the flow in the browser window playwright-cli recording-stop
~~~

recording-stop prints everything the user did as Playwright code:

~~~
Recording stopped. Recorded actions: await page.getByRole('link', { name: 'Products' }).click(); await page.getByRole('textbox', { name: 'Search' }).fill('laptop'); await page.getByRole('textbox', { name: 'Search' }).press('Enter');
~~~

recording-start brings the browser window to the front, so run it against a headed session.

#### Generating a locator 

generate-locator turns a ref or a selector into the locator you would write in a test:

~~~
$ playwright-cli generate-locator e5 # getByRole('button', { name: 'Add to cart' }) $ playwright-cli --raw generate-locator "#checkout button.primary" # getByRole('button', { name: 'Checkout' })
~~~

Pair it with eval when you need the underlying attributes — an id ,
a data-testid , a class — that the snapshot does not show:

~~~
playwright-cli eval "el => el.getAttribute('data-testid')" e5
~~~

#### Highlighting elements 

highlight draws a persistent overlay around an element. It is useful for showing the user which
element you mean, and for making a target obvious in a screenshot or a recorded video .

~~~
playwright-cli highlight e5 playwright-cli highlight e5 --style = "outline: 3px dashed red" playwright-cli highlight e5 --hide # hide one element's highlight playwright-cli highlight --hide # hide every highlight on the page
~~~

Highlights are overlays, not page changes: they do not intercept clicks, so you can leave them up
while interacting with the page.

#### Test generation workflow 

The installed skill documents a fuller plan → generate → heal loop, which builds
on the same mechanic:

Plan — explore the app with the CLI and write a spec file describing what to test.

Generate — replay the spec step by step, collecting the generated code into test files.

Heal — run the failing test with --debug=cli , attach to the paused
page, and use the freshly generated code to repair the stale locator or expectation.

## /agent-cli/commands/tracing

Fonte: https://playwright.dev/agent-cli/commands/tracing

### Tracing

Record execution traces that capture DOM snapshots, screenshots, network activity, and console logs at every step.

#### Commands 

~~~
playwright-cli tracing-start # start recording playwright-cli tracing-stop # stop and save
~~~

#### Basic recording 

~~~
playwright-cli tracing-start playwright-cli goto https://example.com playwright-cli click e5 playwright-cli fill e3 "test" playwright-cli tracing-stop
~~~

Both commands print the paths they write to:

~~~
Trace recording stopped. [Trace](.playwright-cli/traces/trace-1771097322679.trace) [Network log](.playwright-cli/traces/trace-1771097322679.network) [Resources](.playwright-cli/traces/resources)
~~~

The trace is written live — the file links appear as soon as tracing-start runs, so you can open
the viewer while the automation is still going.

File Contents trace-{timestamp}.trace Actions, DOM snapshots before and after each one, screenshots, console messages, timing trace-{timestamp}.network Every request and response, with headers, bodies and timing resources/ Cached images, fonts, stylesheets and scripts needed to replay the page

#### Viewing a trace 

~~~
npx playwright show-trace .playwright-cli/traces/trace-1771097322679.trace
~~~

The Trace Viewer shows a timeline of every action with DOM snapshots
(before and after), screenshots, network requests and responses, console messages, and timing.

#### Workflow: debugging a failing scenario 

~~~
# Start tracing playwright-cli tracing-start # Walk through the failing flow playwright-cli goto https://store.example.com/checkout playwright-cli fill e10 "4111111111111111" playwright-cli click e15 # Check what went wrong playwright-cli snapshot # - text: "Payment processing failed" playwright-cli console error # [ERROR] POST /api/payment 422: {"error":"Card number must include expiry"} # Save trace for analysis playwright-cli tracing-stop
~~~

#### Cleaning up 

Traces can consume significant disk space:

~~~
find .playwright-cli/traces -mtime +7 -delete
~~~

## /agent-cli/commands/test-debugging

Fonte: https://playwright.dev/agent-cli/commands/test-debugging

### Test Debugging

Use the CLI to debug Playwright test failures interactively.

#### Connecting to a paused test 

Run the test with --debug=cli . Do it in the background — the test stays paused and holds the
browser open while you work.

~~~
PLAYWRIGHT_HTML_OPEN = never npx playwright test tests/checkout.spec.ts --debug = cli
~~~

The test pauses at the start and prints the session name to attach to:

~~~
### The test is currently paused at the start ### Debugging Instructions - Run "playwright-cli attach tw-a3f19c" to attach to this test
~~~

~~~
playwright-cli attach tw-a3f19c
~~~

PLAYWRIGHT_HTML_OPEN=never keeps the HTML report from popping open when the run finishes.

#### Exploring the page 

~~~
playwright-cli snapshot # see current state playwright-cli find "Place order" # locate one element on a big page playwright-cli console error # check for errors playwright-cli requests --filter = "/api/" playwright-cli eval "() => document.title" playwright-cli screenshot --filename = debug-state.png
~~~

#### Controlling execution 

Command Description resume Continue running step-over Step over the next call in the test pause-at <file>:<line> Run up to a location and pause there

~~~
playwright-cli pause-at checkout.spec.ts:42 playwright-cli step-over playwright-cli resume
~~~

Because the test is paused at the very start, pause-at is usually the fastest way in: jump
straight to the line where the problem is most likely to be.

#### Reading the generated code 

Every playwright-cli action prints the equivalent Playwright TypeScript. That is the fix you paste
back into the test — most of the time a locator or an expectation needs updating, but it can also be
a genuine bug in the app. See Codegen & Highlighting .

#### Workflow: investigating a flaky test 

~~~
# 1. Run the failing test in the background PLAYWRIGHT_HTML_OPEN = never npx playwright test tests/checkout.spec.ts --debug = cli # 2. Connect playwright-cli attach tw-a3f19c # 3. Record a trace playwright-cli tracing-start # 4. Run to the suspect line playwright-cli pause-at tests/checkout.spec.ts:42 playwright-cli snapshot playwright-cli console playwright-cli requests # 5. Investigate at the failing step playwright-cli screenshot --filename = before-failure.png playwright-cli eval "() => document.querySelector('.spinner')?.style.display" # 6. Save trace, then stop the background test run and re-run it playwright-cli tracing-stop
~~~

Stop the background test run once you are done, then re-run the test to confirm the fix.

## /agent-cli/commands/video-recording

Fonte: https://playwright.dev/agent-cli/commands/video-recording

### Video Recording

Record browser sessions as WebM videos with chapter markers and action callouts.

#### Commands 

Command Description video-start [filename] Start recording video-stop Stop and save video-chapter <title> Show a full-screen chapter card and mark the position video-show-actions Annotate subsequent actions with a callout and highlight video-hide-actions Stop annotating actions

#### Basic recording 

~~~
playwright-cli open https://example.com playwright-cli video-start demo.webm playwright-cli click e5 playwright-cli fill e3 "test" playwright-cli video-stop # Video saved to: .playwright-cli/demo.webm
~~~

Without a filename the video is saved as video-{timestamp}.webm in the output directory.

##### Video size 

~~~
playwright-cli video-start --size = 800x600
~~~

If --size is omitted, the recording is scaled to fit 800x800.

#### Chapter markers 

video-chapter blurs the page and shows a chapter card for the given duration, then removes it —
useful for section transitions in a walkthrough.

~~~
playwright-cli video-start playwright-cli video-chapter "Step 1: Login" --description = "Signing in as a returning user" --duration = 2000 playwright-cli goto https://app.example.com/login playwright-cli fill e3 "user@example.com" playwright-cli fill e5 "password" playwright-cli click e7 playwright-cli video-chapter "Step 2: Navigate to settings" playwright-cli goto /settings playwright-cli video-chapter "Step 3: Update profile" playwright-cli fill e10 "New Display Name" playwright-cli click e15 playwright-cli video-stop
~~~

#### Action callouts 

video-show-actions makes every subsequent command narrate itself in the recording: a callout
names the action and the target element is highlighted, with an animated pointer moving between
action points.

~~~
playwright-cli video-start walkthrough.webm playwright-cli video-show-actions --duration = 600 --position = top-right playwright-cli click e5 playwright-cli fill e3 "test" playwright-cli video-hide-actions playwright-cli video-stop
~~~

Option Description --duration=<ms> How long each callout stays on screen (default 500) --position=<pos> top-left , top , top-right , bottom-left , bottom , bottom-right (default top-right ) --cursor=<mode> pointer animates a mouse pointer (default), none disables it

#### Scripted videos 

For a polished recording — controlled pacing, realistic typing, custom overlays — drive the whole
scenario from a single script with run-code instead of issuing commands one
at a time. Explore the page with the CLI first to collect the locators, then write the script:

~~~
// hero.js async page => { await page . screencast . start ( { path : 'video.webm' , size : { width : 1280 , height : 800 } } ) ; await page . goto ( 'https://demo.playwright.dev/todomvc' ) ; // Chapter card: blurs the page, blocks for the duration, then auto-removes. await page . screencast . showChapter ( 'Adding Todo Items' , { description : 'We will add several items to the todo list.' , duration : 2000 , } ) ; const input = page . getByRole ( 'textbox' , { name : 'What needs to be done?' } ) ; await input . pressSequentially ( 'Walk the dog' , { delay : 60 } ) ; await input . press ( 'Enter' ) ; await page . waitForTimeout ( 1000 ) ; // Sticky overlay: pointer-events are disabled, so it never blocks interaction. const annotation = await page . screencast . showOverlay ( ` <div style="position: absolute; top: 8px; right: 8px; padding: 6px 12px; background: rgba(0,0,0,0.7); border-radius: 8px; font-size: 13px; color: white;"> ✓ Item added successfully </div> ` ) ; await input . pressSequentially ( 'Buy groceries' , { delay : 60 } ) ; await input . press ( 'Enter' ) ; await page . waitForTimeout ( 1500 ) ; await annotation . dispose ( ) ; await page . screencast . stop ( ) ; }
~~~

~~~
playwright-cli run-code --filename = hero.js
~~~

##### Overlay API 

Method Use case page.screencast.start(options) / stop() Start and stop the recording page.screencast.showChapter(title, { description?, duration?, styleSheet? }) Full-screen chapter card with a blurred backdrop page.screencast.showOverlay(html, { duration? }) Custom HTML overlay — callouts, labels, highlights page.screencast.showActions(options) / hideActions() The API behind video-show-actions disposable.dispose() Remove a sticky overlay added without a duration page.screencast.hideOverlays() / showOverlays() Temporarily hide or show all overlays

Overlays are pointer-events: none , so they can stay visible while you click, fill, or interact
with the page. To position one over a specific element, read its box first:

~~~
const bounds = await page . getByText ( 'Walk the dog' ) . boundingBox ( ) ;
~~~

#### Video vs tracing 

Feature Video Tracing Output WebM file Trace files viewable in the Trace Viewer Shows Visual recording DOM snapshots, network, console, actions Best for Demos, documentation, bug reports Debugging and analysis Size Larger Smaller

#### Use cases 

Scenario Approach Bug reproduction Record steps, attach to issue Test documentation Record with chapter markers Agent monitoring Record agent sessions for review Demo creation Script the scenario with run-code and overlays

## /agent-cli/sessions

Fonte: https://playwright.dev/agent-cli/sessions

### Sessions & Dashboard

The CLI keeps the browser profile in memory by default — cookies and storage state are preserved between CLI calls within a session but lost when the browser closes.

#### Named sessions 

Run multiple isolated browser instances:

~~~
playwright-cli open https://playwright.dev playwright-cli -s = example open https://example.com --persistent playwright-cli list
~~~

~~~
### Browsers - default: - status: open - browser-type: chrome - user-data-dir: <in-memory> - headed: false - example: - status: open - browser-type: chrome - user-data-dir: /Users/me/Library/Caches/ms-playwright/daemon/8f2c.../ud-example-chrome - headed: false
~~~

Each session has its own browser instance, cookies, localStorage, IndexedDB, cache, navigation history, open tabs, and console log.

playwright-cli list --all widens the listing to every workspace, and adds the Playwright browser
servers and the local Chrome/Edge profiles that are available to attach to.

#### Environment variable 

~~~
PLAYWRIGHT_CLI_SESSION = todo-app claude .
~~~

All playwright-cli commands in that agent session use the todo-app browser instance.

#### Profile persistence 

##### In-memory (default) 

Cookies and storage persist between commands within a session but are lost when the browser closes:

~~~
playwright-cli open https://example.com
~~~

##### Persistent to disk 

Profile is saved to disk and survives browser restarts. This is equivalent to the default persistent mode in Playwright MCP .

~~~
playwright-cli open https://example.com --persistent
~~~

The profile directory is derived from the workspace and the session name — ud-<session>-<browser> under a per-workspace directory:

Platform Default location macOS ~/Library/Caches/ms-playwright/daemon/<workspace-hash>/ Linux $XDG_CACHE_HOME/ms-playwright/daemon/<workspace-hash>/ (defaults to ~/.cache ) Windows %LOCALAPPDATA%\ms-playwright\daemon\<workspace-hash>\

##### Custom directory 

~~~
playwright-cli open https://example.com --profile = ./my-profile
~~~

#### Session management 

~~~
playwright-cli list # list sessions in this workspace playwright-cli list --all # list sessions across all workspaces playwright-cli -s = name close # close a specific session playwright-cli -s = name detach # detach without closing an attached browser playwright-cli close-all # close all browsers playwright-cli kill-all # force kill (for unresponsive browsers) playwright-cli -s = name delete-data # delete stored profile data
~~~

close stops the browser the CLI launched. For sessions created with attach , use detach — it
tears down the session and leaves the external browser running. See Attach .

#### Dashboard 

Open a visual dashboard to observe and control all running sessions:

~~~
playwright-cli show
~~~

The dashboard provides:

View Description Session grid All active sessions with live screencast, name, URL, and title. Click to zoom in. Session detail Live viewport with tab bar, navigation controls, and full remote mouse/keyboard input. Press Escape to release.

Use cases:

Watch coding agents automate browsers in the background

Take over when an agent gets stuck on a CAPTCHA or 2FA

Close stale sessions or delete data from the UI

##### Options 

~~~
playwright-cli show # launch the dashboard in the background playwright-cli -s = name show # launch it and reveal a specific session playwright-cli show --port = 0 # run as a blocking HTTP server on a random port playwright-cli show --port = 8080 --host = 0.0 .0.0 playwright-cli show --kill # stop the dashboard daemon
~~~

##### Annotation mode 

show --annotate turns the dashboard into a feedback tool: the user draws boxes on the live page
and types comments, and the command returns the annotated screenshot, the snapshot of the marked
region, and the notes. It blocks until the user is done, which makes it the way to ask for a UI
review or design feedback mid-automation.

~~~
playwright-cli open https://example.com playwright-cli show --annotate
~~~

#### Saving and restoring state 

Save authenticated state for reuse across sessions:

~~~
# Login, then save state playwright-cli state-save auth-state.json # Later: restore state in a new session playwright-cli state-load auth-state.json
~~~

#### Workflow: isolated testing 

~~~
# Admin session playwright-cli -s = admin open https://app.example.com --persistent playwright-cli -s = admin state-load admin-auth.json playwright-cli -s = admin goto /admin/settings # User session playwright-cli -s = user open https://app.example.com --persistent playwright-cli -s = user state-load user-auth.json playwright-cli -s = user goto /dashboard # Monitor both playwright-cli show
~~~

## /agent-cli/commands/attach

Fonte: https://playwright.dev/agent-cli/commands/attach

### Attach & Detach

Connect to an existing browser instead of launching a new one.

#### Commands 

Command Description attach <name> Attach to a bound Playwright browser by name attach --cdp=<channel> Connect to a running browser by channel name attach --cdp=<url> Connect via Chrome DevTools Protocol endpoint attach --endpoint=<url> Connect to a Playwright server endpoint attach --extension Connect via Playwright Extension (defaults to Chrome) attach --extension=<channel> Connect via Playwright Extension to a specific channel detach Tear down the session, leaving the external browser running

Exactly one target may be given — combining a positional name with --cdp , --endpoint , or --extension is an error.

#### Finding something to attach to 

~~~
playwright-cli list --all
~~~

Alongside the open sessions, this lists the Playwright browser servers bound in any workspace and
the local Chrome/Edge profiles it found, each with the exact attach command to use:

~~~
### Browsers available to attach via CDP - chrome: - data-dir: /Users/me/Library/Application Support/Google/Chrome - attach (extension): `playwright-cli attach --extension=chrome` - attach (remote debugging): enable at chrome://inspect/#remote-debugging
~~~

#### Attach by channel name 

Connect to a running Chrome or Edge instance by its channel name. The browser must have remote debugging enabled — navigate to chrome://inspect/#remote-debugging in the target browser and check "Allow remote debugging for this browser instance".

~~~
# Attach to Chrome playwright-cli attach --cdp = chrome # Attach to Chrome Canary playwright-cli attach --cdp = chrome-canary # Attach to Microsoft Edge playwright-cli attach --cdp = msedge # Attach to Edge Dev playwright-cli attach --cdp = msedge-dev
~~~

Supported channels: chrome , chrome-beta , chrome-dev , chrome-canary , msedge , msedge-beta , msedge-dev , msedge-canary .

This is the simplest way to connect — no need to start Chrome with special flags or know the debugging port.

#### CDP endpoint 

Connect to any Chromium-based browser with a Chrome DevTools Protocol endpoint:

~~~
# Start Chrome with remote debugging google-chrome --remote-debugging-port = 9222 # Connect from the CLI playwright-cli attach --cdp = http://localhost:9222 playwright-cli snapshot playwright-cli click e5
~~~

Works with:

Chrome / Chromium with --remote-debugging-port

Edge with remote debugging

Electron apps exposing CDP

Cloud browser services (Browserbase, etc.)

#### Playwright server endpoint 

Connect to a remote Playwright server:

~~~
playwright-cli attach --endpoint = ws://localhost:3000 playwright-cli snapshot
~~~

#### Attach by bound name 

A Playwright browser can bind itself under a name — this is how npx playwright test --debug=cli exposes a paused test. Pass the name as a positional argument:

~~~
playwright-cli attach tw-a3f19c
~~~

See Test Debugging .

#### Browser extension 

Connect to your existing browser tabs using the Playwright Extension . This lets you reuse your logged-in sessions, cookies, and installed extensions.

~~~
# Attach to Chrome (default) playwright-cli attach --extension # Attach to a specific channel playwright-cli attach --extension = chrome-canary playwright-cli attach --extension = msedge playwright-cli attach --extension = msedge-dev
~~~

If no channel is specified, the extension attaches to Chrome by default.

##### When to use extension mode 

SSO / 2FA — skip complex login flows by reusing your authenticated session

Browser extensions — interact with pages that depend on installed extensions

Existing tabs — automate pages you already have open

#### Session naming 

Attach creates a session. When --session is not given, the session is named after the target — --cdp=msedge creates a session called msedge , and attach tw-a3f19c creates one called tw-a3f19c — so parallel attaches to Chrome and Edge don't collide on default .

~~~
playwright-cli attach --cdp = chrome -s = debug-session playwright-cli -s = debug-session snapshot playwright-cli -s = debug-session click e5
~~~

#### Detaching 

detach ends the session without touching the browser it attached to. Use close only for
browsers the CLI launched itself.

~~~
playwright-cli detach # detach the default attached session playwright-cli -s = msedge detach # detach a named attached session
~~~

#### Workflow: connect to your running Chrome 

~~~
# 1. In Chrome, go to chrome://inspect/#remote-debugging #    and enable "Allow remote debugging for this browser instance" # 2. Attach by channel name playwright-cli attach --cdp = chrome # 3. Interact with your existing tabs playwright-cli snapshot playwright-cli screenshot --filename = current-state.png # 4. Save state for future headless sessions playwright-cli state-save auth.json # 5. Leave Chrome running playwright-cli -s = chrome detach
~~~

#### Workflow: debugging a remote browser 

~~~
# On the remote machine: start Chrome with debugging google-chrome --remote-debugging-port = 9222 # On your machine: connect via SSH tunnel ssh -L 9222 :localhost:9222 user@remote-host # Attach and inspect playwright-cli attach --cdp = http://localhost:9222 playwright-cli snapshot playwright-cli screenshot --filename = remote-state.png playwright-cli console error
~~~

## /agent-cli/configuration

Fonte: https://playwright.dev/agent-cli/configuration

### Configuration

#### Headed and headless mode 

The CLI runs headless by default. To see the browser:

~~~
playwright-cli open https://playwright.dev --headed
~~~

#### Browser selection 

~~~
playwright-cli open --browser = chrome # Google Chrome (default) playwright-cli open --browser = firefox # Mozilla Firefox playwright-cli open --browser = webkit # WebKit (Safari engine) playwright-cli open --browser = msedge # Microsoft Edge
~~~

#### Device emulation 

~~~
# Emulate a generic mobile device: Pixel 10 for Chromium, iPhone 17 for WebKit playwright-cli open --mobile # Emulate a named device from the Playwright device registry playwright-cli open --device = "iPhone 15"
~~~

--mobile is worth reaching for by default when a mobile layout is acceptable: mobile pages are
usually lighter, so their snapshots are smaller and cheaper.

#### Profile modes 

##### In-memory (default) 

Cookies and storage persist between commands but are lost when the browser closes:

~~~
playwright-cli open https://example.com
~~~

##### Persistent 

Profile saved to disk, survives browser restarts:

~~~
playwright-cli open https://example.com --persistent
~~~

##### Custom profile directory 

~~~
playwright-cli open https://example.com --profile = ./my-profile
~~~

##### Isolated 

Explicit in-memory mode — equivalent to the default but can be set in the config file:

~~~
{ "browser" : { "isolated" : true } }
~~~

#### Configuration file 

For advanced settings, use a config file:

~~~
playwright-cli open example.com --config = path/to/config.json
~~~

Configuration is merged from four sources, each overriding the previous one:

~/.playwright/cli.config.json — global defaults for every workspace

.playwright/cli.config.json in the workspace — loaded automatically when present, overridden with explicit --config

PLAYWRIGHT_MCP_* environment variables

Command-line options such as --browser , --headed , --device , --profile

##### Full config schema 

~~~
{ browser ? : { browserName ? : 'chromium' | 'firefox' | 'webkit' ; isolated ? : boolean ; // keep the profile in memory userDataDir ? : string ; launchOptions ? : { channel ? : string ; // 'chrome', 'msedge', ... headless ? : boolean ; executablePath ? : string ; args ? : string [ ] ; chromiumSandbox ? : boolean ; slowMo ? : number ; timeout ? : number ; proxy ? : { server : string ; // e.g., "http://myproxy:3128" bypass ? : string ; // e.g., ".com,chromium.org" username ? : string ; password ? : string ; } ; } ; contextOptions ? : { viewport ? : { width : number ; height : number } ; locale ? : string ; timezoneId ? : string ; userAgent ? : string ; colorScheme ? : 'light' | 'dark' | 'no-preference' ; storageState ? : string ; permissions ? : string [ ] ; // e.g., ['geolocation', 'clipboard-read'] ignoreHTTPSErrors ? : boolean ; serviceWorkers ? : 'allow' | 'block' ; } ; cdpEndpoint ? : string ; cdpHeaders ? : Record < string , string > ; cdpTimeout ? : number ; // defaults to 30000, 0 disables remoteEndpoint ? : string | { endpoint : string , headers ? , slowMo ? , timeout ? } ; initPage ? : string [ ] ; // TypeScript files for page setup initScript ? : string [ ] ; // JavaScript files for page init } ; extension ? : boolean ; server ? : { port ? : number ; host ? : string ; allowedHosts ? : string [ ] ; } ; capabilities ? : string [ ] ; // MCP tool capabilities; the CLI enables all of them saveSession ? : boolean ; sharedBrowserContext ? : boolean ; outputDir ? : string ; outputMaxSize ? : number ; // eviction threshold for output files, in bytes console ? : { level ? : 'error' | 'warning' | 'info' | 'debug' } ; network ? : { allowedOrigins ? : string [ ] ; // e.g., ["https://api.example.com", "http://localhost:*"] blockedOrigins ? : string [ ] ; } ; secrets ? : Record < string , string > ; testIdAttribute ? : string ; // default: "data-testid" timeouts ? : { action ? : number ; // default: 5000ms navigation ? : number ; // default: 60000ms expect ? : number ; // default: 5000ms settle ? : number ; // default: 500ms } ; imageResponses ? : 'allow' | 'omit' ; snapshot ? : { mode ? : 'full' | 'none' ; boxes ? : boolean ; // include [box=x,y,width,height] in snapshots } ; allowUnrestrictedFileAccess ? : boolean ; codegen ? : 'typescript' | 'python' | 'java' | 'csharp' | 'none' ; }
~~~

##### Example configs 

Local development:

~~~
{ "browser" : { "launchOptions" : { "headless" : false } } }
~~~

CI environment:

~~~
{ "browser" : { "launchOptions" : { "headless" : true } , "contextOptions" : { "viewport" : { "width" : 1280 , "height" : 720 } } } , "outputDir" : "./test-output" }
~~~

Behind a proxy:

~~~
{ "browser" : { "launchOptions" : { "proxy" : { "server" : "http://proxy.corp.example.com:8080" , "bypass" : "localhost,*.internal.com" } } } }
~~~

Device emulation:

~~~
{ "browser" : { "contextOptions" : { "viewport" : { "width" : 375 , "height" : 812 } , "userAgent" : "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X)..." } } }
~~~

Init scripts:

~~~
{ "browser" : { "initScript" : [ "./setup.js" ] , "initPage" : [ "./setup-page.ts" ] } }
~~~

#### Print resolved config 

See the final config after merging CLI options, environment variables, and config files:

~~~
playwright-cli config-print
~~~

#### Browser extension 

Connect to your existing browser tabs instead of launching a new browser:

~~~
playwright-cli attach --extension
~~~

See Attach for details.

#### Environment variables 

Variable Description PLAYWRIGHT_CLI_SESSION Default session name PLAYWRIGHT_MCP_ALLOWED_HOSTS Allowed hosts for the server (comma-separated) PLAYWRIGHT_MCP_ALLOWED_ORIGINS Origins the browser may request (semicolon-separated) PLAYWRIGHT_MCP_ALLOW_UNRESTRICTED_FILE_ACCESS Allow file access outside the workspace PLAYWRIGHT_MCP_BLOCKED_ORIGINS Origins to block (semicolon-separated) PLAYWRIGHT_MCP_BLOCK_SERVICE_WORKERS Block service workers PLAYWRIGHT_MCP_BROWSER Browser to use (chrome, firefox, webkit, msedge, ...) PLAYWRIGHT_MCP_CAPS Enable capabilities (comma-separated) PLAYWRIGHT_MCP_CDP_ENDPOINT CDP endpoint PLAYWRIGHT_MCP_CDP_HEADERS Headers to send with the CDP connect request PLAYWRIGHT_MCP_CDP_TIMEOUT CDP connect timeout (ms) PLAYWRIGHT_MCP_CODEGEN Code generation language PLAYWRIGHT_MCP_CONFIG Config file path PLAYWRIGHT_MCP_CONSOLE_LEVEL Console message level PLAYWRIGHT_MCP_DEVICE Device to emulate PLAYWRIGHT_MCP_EXECUTABLE_PATH Custom browser executable PLAYWRIGHT_MCP_EXTENSION Connect via browser extension PLAYWRIGHT_MCP_GRANT_PERMISSIONS Browser permissions (comma-separated) PLAYWRIGHT_MCP_HEADLESS Run headless PLAYWRIGHT_MCP_HOST Host to bind the server to PLAYWRIGHT_MCP_IGNORE_HTTPS_ERRORS Ignore HTTPS errors PLAYWRIGHT_MCP_IMAGE_RESPONSES allow or omit PLAYWRIGHT_MCP_INIT_PAGE Page init TypeScript PLAYWRIGHT_MCP_INIT_SCRIPT Page init JavaScript PLAYWRIGHT_MCP_ISOLATED In-memory profile PLAYWRIGHT_MCP_MOBILE Emulate a generic mobile device PLAYWRIGHT_MCP_OUTPUT_DIR Output directory PLAYWRIGHT_MCP_OUTPUT_MAX_SIZE Output eviction threshold (bytes) PLAYWRIGHT_MCP_PORT Server port PLAYWRIGHT_MCP_PROFILE_DIR_NAME Profile directory name for extension mode PLAYWRIGHT_MCP_PROXY_BYPASS Domains to bypass proxy PLAYWRIGHT_MCP_PROXY_SERVER Proxy server URL PLAYWRIGHT_MCP_REMOTE_HEADERS Headers for the remote endpoint connect request PLAYWRIGHT_MCP_SANDBOX Enable or disable the Chromium sandbox PLAYWRIGHT_MCP_SECRETS_FILE Secrets file (dotenv) PLAYWRIGHT_MCP_STORAGE_STATE Storage state file PLAYWRIGHT_MCP_TEST_ID_ATTRIBUTE Test ID attribute PLAYWRIGHT_MCP_TIMEOUT_ACTION Action timeout (ms) PLAYWRIGHT_MCP_TIMEOUT_NAVIGATION Navigation timeout (ms) PLAYWRIGHT_MCP_TIMEOUT_SETTLE Post-action settle timeout (ms) PLAYWRIGHT_MCP_USER_AGENT Custom user agent PLAYWRIGHT_MCP_USER_DATA_DIR Profile directory PLAYWRIGHT_MCP_VIEWPORT_SIZE Viewport size (e.g., "1280x720")

#### All open and attach parameters 

~~~
playwright-cli open [ url ] # open browser playwright-cli open --headed # show browser window playwright-cli open --browser = firefox # specific browser playwright-cli open --mobile # generic mobile device playwright-cli open --device = "iPhone 15" # named device playwright-cli open --persistent # persist profile to disk playwright-cli open --profile = < path > # custom profile directory playwright-cli open --config = file.json # use config file playwright-cli attach [ name ] # attach to a bound browser by name playwright-cli attach --extension # connect via extension playwright-cli attach --cdp = chrome # connect to a running channel playwright-cli attach --cdp = < url > # connect via CDP endpoint playwright-cli attach --endpoint = < url > # connect to a Playwright server playwright-cli attach --config = file.json # use config file
~~~

