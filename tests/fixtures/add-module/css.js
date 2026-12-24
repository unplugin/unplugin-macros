import { asyncCss, css } from './macros.ts' with { type: 'macro' }
import './base.css'

css('.first { color: red }')
css('.first { color: red }')
css('.second { color: blue }')
await asyncCss('.third { color: cyan }')
