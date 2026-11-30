import { css, cssAsync } from './macro.ts' with { type: 'macro' }

export {}

await cssAsync('.async {color: red}')
css('.sync {color: blue}')
