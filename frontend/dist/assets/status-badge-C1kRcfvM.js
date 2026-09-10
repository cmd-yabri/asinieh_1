import{c as s,u as r,j as c,d as l,p as m}from"./index-D7jwHo84.js";import{T as p}from"./triangle-alert-CdyvW7QN.js";/**
 * @license lucide-react v1.25.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const u=[["path",{d:"M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z",key:"3c2336"}],["path",{d:"m9 12 2 2 4-4",key:"dzmm74"}]],d=s("badge-check",u);/**
 * @license lucide-react v1.25.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const v=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["line",{x1:"9",x2:"15",y1:"15",y2:"9",key:"1dfufj"}]],y=s("circle-slash",v);/**
 * @license lucide-react v1.25.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const g=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"M12 6v6h4",key:"135r8i"}]],t=s("clock-3",g),h={PAID:{variant:"success",icon:d},PARTIAL:{variant:"warning",icon:t},UNPAID:{variant:"destructive",icon:y}},A={SCHEDULED:{variant:"warning",icon:t},COMPLETED:{variant:"success",icon:d},CANCELLED:{variant:"destructive",icon:p}};function E({status:n,className:e}){const{t:i}=r(),a=h[n]||{variant:"outline",icon:t},o=a.icon;return c.jsxs(l,{variant:a.variant,className:m("gap-1.5",e),children:[c.jsx(o,{className:"h-3.5 w-3.5"}),i(`domain.paymentStatus.${n}`,n)]})}function k({status:n,className:e}){const{t:i}=r(),a=A[n]||{variant:"outline",icon:t},o=a.icon;return c.jsxs(l,{variant:a.variant,className:m("gap-1.5",e),children:[c.jsx(o,{className:"h-3.5 w-3.5"}),i(`domain.appointmentStatus.${n}`,n)]})}export{k as A,E as P};
