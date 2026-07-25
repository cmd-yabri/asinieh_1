import{c as l,j as n,x as r,k as A}from"./index-DSND7Q1I.js";import{A as o,P as s}from"./domain-C0as-bxr.js";import{T as m}from"./triangle-alert-B9Oa0DQF.js";/**
 * @license lucide-react v1.25.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const d=[["path",{d:"M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z",key:"3c2336"}],["path",{d:"m9 12 2 2 4-4",key:"dzmm74"}]],E=l("badge-check",d);/**
 * @license lucide-react v1.25.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const T=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["line",{x1:"9",x2:"15",y1:"15",y2:"9",key:"1dfufj"}]],N=l("circle-slash",T);/**
 * @license lucide-react v1.25.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const P=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"M12 6v6h4",key:"135r8i"}]],e=l("clock-3",P),v={PAID:{label:s.PAID,variant:"success",icon:E},PARTIAL:{label:s.PARTIAL,variant:"warning",icon:e},UNPAID:{label:s.UNPAID,variant:"destructive",icon:N}},L={SCHEDULED:{label:o.SCHEDULED,variant:"warning",icon:e},COMPLETED:{label:o.COMPLETED,variant:"success",icon:E},CANCELLED:{label:o.CANCELLED,variant:"destructive",icon:m}};function h({status:c,className:t}){const a=v[c]||{label:c,variant:"outline",icon:e},i=a.icon;return n.jsxs(r,{variant:a.variant,className:A("gap-1.5",t),children:[n.jsx(i,{className:"h-3.5 w-3.5"}),a.label]})}function p({status:c,className:t}){const a=L[c]||{label:c,variant:"outline",icon:e},i=a.icon;return n.jsxs(r,{variant:a.variant,className:A("gap-1.5",t),children:[n.jsx(i,{className:"h-3.5 w-3.5"}),a.label]})}export{p as A,h as P};
