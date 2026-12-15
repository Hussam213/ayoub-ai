These two need a real DOM. They are not part of the dependency-free suite in test/.

    npm i jsdom
    node test/manual/page-dom-proof.mjs

page-dom-extract.mjs pulls the click and type scripts out of android/page/Page.java,
so the proof runs the shipped native scripts rather than a copy.
