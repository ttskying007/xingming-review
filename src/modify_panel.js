const fs = require('fs');
const path = require('path');
const f = path.join(__dirname, 'src', 'components', 'panels', 'ZiweiPanel.tsx');
let c = fs.readFileSync(f, 'utf8');

// 1. Add imports
c = c.replace(
  'import ZiweiZihuaDiagram from "../visualizations/ZiweiZihuaDiagram.tsx";',
  'import ZiweiZihuaDiagram from "../visualizations/ZiweiZihuaDiagram.tsx";\nimport ZiweiDayunTab from "./ZiweiDayunTab.tsx";\nimport ZiweiLiunianTab from "./ZiweiLiunianTab.tsx";'
);

// 2. Add tab state
c = c.replace(
  'const [viewMode, setViewMode] = useState<"chart" | "text">("chart");',
  'const [viewMode, setViewMode] = useState<"chart" | "text">("chart");\n  const [activeTab, setActiveTab] = useState<"overview" | "dayun" | "liunian">("overview");'
);

// 3. Read tab buttons and fix
let tc = fs.readFileSync(path.join(__dirname, 'tab_buttons.txt'), 'utf8');
tc = tc.replace('      </>', '      <>');

// 4. Insert tab buttons before chart SVG
const svgMarker = '      {/* ' + '\u7d2b\u5fae\u76d8\u9762' + 'SVG */}';
c = c.replace(svgMarker, tc + '\n' + svgMarker);

// 5. Close overview conditional
const endPattern = '    </div>\n  );\n}';
const newEnd = '      </>\n      )}\n    </div>\n  );\n}';
c = c.replace(endPattern, newEnd);

fs.writeFileSync(f, c, 'utf8');
console.log('Done! Length:', c.length);
