# Building the deployable Worker

The Worker imports `@cloudflare/puppeteer`, which the runtime cannot resolve on its own, so the
script that goes to Cloudflare is a bundle. Two node builtins the package reaches for (`node:fs`,
`node:path`) are aliased to small stubs in this directory: a browser we drive has no disk, and the
fill path never writes a file.

    npm i esbuild@0.24.0 @cloudflare/puppeteer
    ./node_modules/.bin/esbuild workers/ayoub-ai-web/index.js \
      --bundle --minify --format=esm --platform=neutral --main-fields=module,main \
      --alias:node:fs=workers/ayoub-ai-web/build/stub-fs.js \
      --alias:node:path=workers/ayoub-ai-web/build/stub-path.js \
      --outfile=worker.js

Upload with the module named `index.js` (curl takes the module name from the filename, so set
`filename=index.js` explicitly):

    curl -X PUT -H "Authorization: Bearer $CF_TOKEN" \
      -F 'metadata={"main_module":"index.js"};type=application/json' \
      -F 'index.js=@worker.js;filename=index.js;type=application/javascript+module' \
      "https://api.cloudflare.com/client/v4/accounts/07ca984c66774544e88000e24e8ad354/workers/scripts/ayoub-ai-web"

The script needs `nodejs_compat` in its compatibility flags, and the `BROWSER` binding (Browser
Rendering) before `/use` can fill a login without Firecrawl.
