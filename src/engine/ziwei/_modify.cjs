const fs = require('fs');
const path = require('path');
const f = path.join(__dirname, '..', 'components', 'panels', 'ZiweiPanel.tsx');
let c = fs.readFileSync(f, 'utf8');
c = c.replace(
  'import ZiweiZihuaDiagram from "../visualizations/ZiweiZihuaDiagram.tsx";',
  'import ZiweiZihuaDiagram from "../visualizations/ZiweiZihuaDiagram.tsx";\nimport ZiweiDayunTab from "./ZiweiDayunTab.tsx";\nimport ZiweiLiunianTab from "./ZiweiLiunianTab.tsx";'
);
c = c.replace(
  'const [viewMode, setViewMode] = useState<"chart" | "text">("chart");',
  'const [viewMode, setViewMode] = useState<"chart" | "text">("chart");\n  const [activeTab, setActiveTab] = useState<"overview" | "dayun" | "liunian">("overview");'
);
let tc = fs.readFileSync(path.join(__dirname, '..', '..', 'tab_buttons.txt'), 'utf8');
tc = tc.replace('      </>', '      <>');
const marker = '      {/* \u7d2b\u5fae\u76d8\u9762SVG */}';
c = c.replace(marker, tc + '\n' + marker);
c = c.replace('    </div>\n  );\n}', '      </>\n      )}\n    </div>\n  );\n}');
fs.writeFileSync(f, c, 'utf8');
console.log('Done! Length:', c.length);
