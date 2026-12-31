(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.JobMessageEstimator = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const WORD_NUMBERS = { one: 1, a: 1, an: 1, each: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  const quantity = value => {
    if (value == null) return null;
    const key = String(value).toLowerCase().replace(/,/g, '');
    return WORD_NUMBERS[key] ?? (Number.isFinite(Number(key)) ? Number(key) : null);
  };
  const NUMBER = '(?:about\\s+|around\\s+|approximately\\s+|approx\\.?\\s*|~\\s*)?(one|a|an|two|three|four|five|six|seven|eight|nine|ten|\\d[\\d,]*(?:\\.\\d+)?)';
  const AREA_UNIT = '(?:sq\\.?\\s*ft\\.?|sq\\.?\\s*feet|square\\s*feet|square\\s*ft\\.?|sf)';
  const LENGTH_UNIT = '(?:linear\\s+)?(?:ft\\.?|feet|foot|linear\\s+feet)';
  const isNegated = (text, start) => /(?:\bno\s+|\bnot\s+|\bwithout\s+|\bnever\s+|\bskip\s+|\bexclude\s+|\bexcluded\s+|\bdo\s+not\s+|\bdon['’]t\s+)(?:[\w-]+\s+){0,4}$/i.test(text.slice(Math.max(0, start - 55), start));
  const TASK_NOUNS = '(?:tiles?|tiling|carpet|pads?|padding|seams?|seaming|thin\\s*set|thinset|mortar|grout|glue|adhesive)';
  const hasGlobalCancellation = text => /\bno\s+(?:(?:additional|further)\s+)?work\s+(?:(?:is|was|were|has\s+been)\s+)?(?:requested|needed|required|to\s+be\s+done)\b|\bno\s+work\s+to\s+do\b|\b(?:cancel|cancelled|canceled|cancelling|canceling)\s+(?:(?:the|this|entire|whole|all)\s+)*(?:job|project|work|request|scope)\b|\b(?:job|project|work|request|scope)\s+(?:(?:has\s+been|is)\s+)?(?:cancelled|canceled)\b|\b(?:do\s+not|don['’]t)\s+proceed\b|\b(?:decided|decides|chose|elected)\s+not\s+to\s+(?:proceed|move\s+forward)\b|\b(?:decided|chose|elected)\s+to\s+cancel\b|\b(?:do\s+not|don['’]t)\s+(?:price|estimate|quote)\s+(?:(?:the|this|any)\s+)?(?:work|job|project|scope)\b/i.test(text);
  const uniquePositive = matches => {
    const values = [...new Set(matches.filter(x => !x.negated).map(x => x.value))];
    return { value: values.length === 1 ? values[0] : null, conflict: values.length > 1, negated: matches.some(x => x.negated) };
  };
  function quantityMatches(text, targetPattern, unitPattern) {
    const matches = [];
    const quantityRe = new RegExp(`${NUMBER}\\s*${unitPattern}`, 'gi');
    const targetRe = new RegExp(`\\b(?:${targetPattern})\\b`, 'gi');
    const postJoiner = /^\s*(?:(?:install\w*|area|length|is|are|measures?|measured|about|around|approximately|approx\.?|long|each|of)\s*|[,:=]\s*){0,6}$/i;
    const hasTaskNoun = value => new RegExp(`\\b${TASK_NOUNS}\\b`, 'i').test(value);
    const localEnd = index => {
      const boundary = /[,;.!?\n]/g;
      boundary.lastIndex = index;
      return boundary.exec(text)?.index ?? text.length;
    };
    const quantities = [];
    let match;
    while ((match = quantityRe.exec(text))) {
      const raw = match[1].replace(/^(?:about|around|approximately|approx\\.?|~)\\s*/i, '');
      quantities.push({ start: match.index, end: quantityRe.lastIndex, value: quantity(raw) });
    }
    const targets = [];
    while ((match = targetRe.exec(text))) targets.push({ start: match.index, end: targetRe.lastIndex });
    for (const measure of quantities) {
      if (measure.value == null) continue;
      for (const target of targets) {
        let associated = false;
        if (measure.end <= target.start) {
          const gap = text.slice(measure.end, target.start);
          associated = target.start - measure.end <= 42 && /^(?:\s*(?:(?:of|the|existing|each)\s*){0,4}(?:(?:ceramic|porcelain|cut|floor|wall|replacement|vinyl|stone|natural|large|small)\s*)*)$/i.test(gap) && !hasTaskNoun(gap);
        } else if (target.end <= measure.start) {
          const gap = text.slice(target.end, measure.start);
          const clauseEnd = localEnd(measure.end);
          const afterMeasure = text.slice(measure.end, clauseEnd);
          const clauseStart = Math.max(text.lastIndexOf(',', target.start), text.lastIndexOf(';', target.start), text.lastIndexOf('.', target.start), text.lastIndexOf('!', target.start), text.lastIndexOf('?', target.start), text.lastIndexOf('\n', target.start)) + 1;
          const listBeforeTarget = new RegExp(`\\b${TASK_NOUNS}\\b[^,;.!?\\n]{0,18}\\b(?:and|or)\\s*$`, 'i').test(text.slice(clauseStart, target.start));
          associated = measure.start - target.end <= 42 && postJoiner.test(gap) && !hasTaskNoun(gap) && !hasTaskNoun(afterMeasure) && !listBeforeTarget;
        }
        if (associated) {
          matches.push({ value: measure.value, negated: isNegated(text, measure.start) || isNegated(text, target.start) });
          if (target.end <= measure.start) {
            const tail = text.slice(measure.end, localEnd(measure.end));
            const additional = new RegExp(`^\\s*(?:and|or|plus)\\s*${NUMBER}\\s*${unitPattern}`, 'i').exec(tail);
            if (additional) matches.push({ value: quantity(additional[1].replace(/^(?:about|around|approximately|approx\\.?|~)\\s*/i, '')), negated: isNegated(text, measure.end + additional.index) });
          }
          break;
        }
      }
    }
    return matches.filter(x => x.value != null);
  }
  function countMatches(text, targetPattern) {
    const matches = [];
    const re = new RegExp(`${NUMBER}\\s+(?:cut\\s+)?${targetPattern}\\b`, 'gi');
    let match;
    while ((match = re.exec(text))) {
      const raw = match[1].replace(/^(?:about|around|approximately|approx\.?|~)\s*/i, '');
      matches.push({ value: quantity(raw), negated: isNegated(text, match.index) });
    }
    return matches.filter(x => x.value != null);
  }
  function taskMentioned(text, aliases) {
    return aliases.some(alias => new RegExp(`\\b${alias}\\b`, 'i').test(text));
  }
  function isClearSetOrPutRequest(text, action, clauseStart) {
    const verb = text.slice(action.start, action.end).toLowerCase();
    if (verb !== 'set' && verb !== 'put') return true;
    const prefix = text.slice(clauseStart, action.start).trim();
    // These bare forms are imperative requests; a subject before set/put is tense-ambiguous.
    return /^(?:please\s+)?$/i.test(prefix) || /(?:^|\band\s*|\bthen\s*|\band\s+then\s*)(?:please\s*)?$/i.test(prefix) || /\b(?:will|shall|should|must|need\s+to|plan\s+to|going\s+to)$/i.test(prefix);
  }
  function clauseHasPastTimeCue(text, index) {
    const before = text.slice(0, index);
    const start = Math.max(before.lastIndexOf(','), before.lastIndexOf(';'), before.lastIndexOf('.'), before.lastIndexOf('!'), before.lastIndexOf('?'), before.lastIndexOf('\n')) + 1;
    const endMatch = /[,;.!?\n]/.exec(text.slice(index));
    const end = endMatch ? index + endMatch.index : text.length;
    return /\b(?:yesterday|last\s+(?:year|month|week|night)|\d+\s+(?:years?|months?|weeks?|days?)\s+ago|previously|earlier|already\s+(?:installed|set|laid|put|fitted|fit|applied)|(?:was|were|has\s+been|had\s+been)\s+(?:completed|finished|installed|set|laid|put|fitted|fit|applied))\b/i.test(text.slice(start, end));
  }
  function taskActionStatus(text, targetPattern, actionPattern, allowSharedList = false) {
    const targetRe = new RegExp(`\\b(?:${targetPattern})\\b`, 'gi');
    const actionRe = new RegExp(`\\b(?:${actionPattern})\\b`, 'gi');
    const targets = [], actions = [];
    let match;
    while ((match = targetRe.exec(text))) targets.push({ start: match.index, end: targetRe.lastIndex });
    while ((match = actionRe.exec(text))) actions.push({ start: match.index, end: actionRe.lastIndex });
    let positive = false, negatedAction = false, negatedMention = false;
    const hardBoundary = /[.;!?\n]/g;
    for (const target of targets) {
      const left = text.slice(0, target.start);
      const priorBoundaries = [...left.matchAll(/[.;!?\n]/g)];
      const clauseStart = priorBoundaries.length ? priorBoundaries[priorBoundaries.length - 1].index + 1 : 0;
      const right = text.slice(target.end);
      const boundary = hardBoundary.exec(right);
      const clauseEnd = boundary ? target.end + boundary.index : text.length;
      const clauseActions = actions.filter(action => action.start >= clauseStart && action.end <= clauseEnd);
      const clauseText = text.slice(clauseStart, clauseEnd);
      const otherWorkContext = /\b(?:other|different|previous|prior|past|separate)\s+(?:job|project|work|request)\b|\b(?:job|project|work|request)\s+(?:involved|included|was\s+for|is\s+for)\b/i.test(clauseText);
      const canceledTaskAction = new RegExp(`\\b(?:cancel(?:s|ed|led|ing)?|call(?:s|ed)?\\s+off|decid(?:e|es|ed|ing)\\s+against)\\b[^,;.!?\\n]{0,55}\\b(?:${actionPattern})\\b[^,;.!?\\n]{0,70}\\b(?:${targetPattern})\\b`, 'i').test(clauseText);
      if (otherWorkContext) continue;
      if (canceledTaskAction) {
        negatedAction = true;
        continue;
      }
      for (const action of clauseActions) {
        if (!isClearSetOrPutRequest(text, action, clauseStart)) continue;
        if (clauseHasPastTimeCue(text, action.start) || clauseHasPastTimeCue(text, target.start)) continue;
        const before = action.end <= target.start;
        const gap = before ? text.slice(action.end, target.start) : text.slice(target.end, action.start);
        const close = before ? target.start - action.end <= 55 : action.start - target.end <= 45;
        const postposedGap = /^(?:\s*(?:(?:is|are|was|were|to)\s*)?|[\s:=-]*)$/i;
        const directObjectGap = new RegExp(`^\\s*(?:(?:about|around|approximately|approx\\.?|~)\\s*)?(?:(?:one|a|an|two|three|four|five|six|seven|eight|nine|ten|\\d[\\d,]*(?:\\.\\d+)?)\\s*(?:(?:${AREA_UNIT}|${LENGTH_UNIT})\\s*)?(?:of\\s+)?)?(?:(?:new|existing|old|ceramic|porcelain|cut|floor|wall|replacement|vinyl|stone|natural|large|small)\\s*)*$`, 'i');
        let associated = close && (before ? directObjectGap.test(gap) : postposedGap.test(gap));
        if (!associated && allowSharedList && before && clauseActions.length === 1 && action.start <= clauseStart + 18 && target.start - action.end <= 100) {
          const firstTask = new RegExp(`\\b${TASK_NOUNS}\\b`, 'i').exec(text.slice(action.end, clauseEnd));
          if (firstTask) {
            const firstTaskEnd = action.end + firstTask.index + firstTask[0].length;
            const listGap = text.slice(firstTaskEnd, target.start);
            const safeListText = listGap.replace(/\b(?:and|or|plus|sq|square|ft|feet|foot|linear|carpet|pad|padding|tile|tiles|seam|seams|seaming)\b|[\d~.,\s]/gi, '');
            const measuredEntry = /(?:\d[\d,]*(?:\.\d+)?\s*(?:sq\.?\s*ft\.?|sf|linear\s+ft\.?|ft\.?|feet|foot|square\s+feet))/i.test(listGap);
            associated = target.start >= firstTaskEnd && measuredEntry && /(?:,|\band\b|\bor\b|\bplus\b)/i.test(listGap) && safeListText === '';
          }
        }
        if (!associated) continue;
        if (isNegated(text, action.start)) negatedAction = true;
        else positive = true;
      }
      if (isNegated(text, target.start)) negatedMention = true;
      const afterTarget = text.slice(target.end, clauseEnd);
      if (/^\s*(?:(?:is|are)\s+)?(?:not\s+included|excluded|not\s+(?:needed|required|included)|isn['’]t\s+included|aren['’]t\s+included)\b/i.test(afterTarget)) negatedMention = true;
      if (/^\s*(?:(?:is|are|was|were|has\s+been)\s+)?(?:cancelled|canceled)\b/i.test(afterTarget)) negatedMention = true;
    }
    return { positive, negatedAction, negatedMention };
  }
  function padUnderCarpetActionStatus(text) {
    const re = /\b(?:apply|applies|applying|put|puts|putting|lay|lays|laying)\s+(?:(?:a|an|the)\s+)?(?:carpet\s+)?(?:pad|padding)\s+under\s+(?:(?:the|remaining|existing|new)\s+){0,2}carpet\b/gi;
    let positive = false, negatedAction = false, match;
    while ((match = re.exec(text))) {
      if (clauseHasPastTimeCue(text, match.index)) continue;
      if (isNegated(text, match.index)) negatedAction = true;
      else positive = true;
    }
    return { positive, negatedAction };
  }

  function parseJobDescription(input) {
    const text = String(input ?? '');
    const tasks = [];
    const materials = [];
    const ambiguities = [];
    if (hasGlobalCancellation(text)) {
      return { text, tasks, materials, ambiguities: ['Global no-work / cancellation statement detected; all candidate work is excluded from pricing and requires confirmation.'], materialPayer: '' };
    }
    const tileMention = taskMentioned(text, ['tile', 'tiles', 'tiling']);
    const tileStatus = taskActionStatus(text, 'tiles?', 'install(?:s|ing)?|set|lay(?:s|ing)?|place|put|replace', true);
    const tileRemoval = taskActionStatus(text, 'tiles?', 'remove|pull|take\\s+out|tear\\s+out|rip\\s+up');
    const tileNegated = tileStatus.negatedAction || tileStatus.negatedMention;
    if (tileMention && tileStatus.positive && !tileNegated) {
      const tileTypeKnown = /\b(?:ceramic|porcelain)\b/i.test(text);
      const area = uniquePositive(quantityMatches(text, 'tiles?', AREA_UNIT));
      const count = uniquePositive(countMatches(text, 'tiles?'));
      const task = { id: 'tile-install', label: 'Tile installation', explicitArea: area.value, explicitAreaUnit: area.value == null ? '' : 'sq ft', explicitCount: count.value, explicitCountUnit: count.value == null ? '' : 'tiles' };
      tasks.push(task);
      if (area.conflict || area.negated) ambiguities.push('Tile area is conflicting or negated; quantity left blank for confirmation.');
      if (!tileTypeKnown) ambiguities.push('Tile type is not stated; confirm ceramic / porcelain applicability before using the workspace tile labor low.');
      if (count.conflict || count.negated) ambiguities.push('Tile piece count is conflicting or negated; count left blank for confirmation.');
      if (count.value != null) ambiguities.push(area.value == null ? `${count.value} tile(s) is a piece count, not measured floor area; tile size and area are not stated.` : `${count.value} tile(s) is a piece count and is not converted to area; the separate measured area is retained.`);
      if (area.value == null) ambiguities.push('Tile installation area is not stated clearly; tile count is not converted to area.');
    } else if (tileNegated) ambiguities.push('Tile work is explicitly negated in the message; excluded from pricing and requires confirmation.');
    else if (tileRemoval.positive) ambiguities.push('Tile removal is mentioned; removal is not treated as installation or priced by this parser.');
    else if (tileMention && !tileStatus.positive) ambiguities.push('Tile is mentioned without a clearly associated installation verb; no tile installation price is generated.');

    const carpetPadMention = /\bcarpet\b/i.test(text) && /\b(?:pad|padding)\b/i.test(text);
    const padStatus = taskActionStatus(text, '(?:carpet\\s+)?(?:pad|padding)', 'install(?:s|ing)?|fit|put|place|lay(?:s|ing)?|apply|applies|applying|add|replace', true);
    const underCarpetPadStatus = padUnderCarpetActionStatus(text);
    const padRemoval = taskActionStatus(text, '(?:carpet\\s+)?(?:pad|padding)', 'remove|pull|take\\s+out|tear\\s+out|rip\\s+up');
    const padNegated = padStatus.negatedAction || padStatus.negatedMention || underCarpetPadStatus.negatedAction;
    if (carpetPadMention && (padStatus.positive || underCarpetPadStatus.positive) && !padNegated) {
      const area = uniquePositive(quantityMatches(text, '(?:carpet\\s+)?(?:pad|padding)', AREA_UNIT));
      tasks.push({ id: 'carpet-pad-install', label: 'Carpet pad installation', explicitArea: area.value, explicitAreaUnit: area.value == null ? '' : 'sq ft', explicitCount: null, explicitCountUnit: '' });
      if (area.conflict || area.negated) ambiguities.push('Carpet pad area is conflicting or negated; quantity left blank for confirmation.');
      else if (area.value == null) ambiguities.push('Carpet / pad area is not stated clearly; references such as “remaining carpet” do not specify a measurable quantity.');
    } else if (padNegated) ambiguities.push('Carpet pad work is explicitly negated in the message; excluded from pricing and requires confirmation.');
    else if (padRemoval.positive) ambiguities.push('Carpet pad removal is mentioned; removal is not treated as installation or priced by this parser.');
    else if (carpetPadMention && !padStatus.positive) ambiguities.push('Carpet pad is mentioned without a clearly associated installation verb; no pad installation price is generated.');

    const hotIronMentioned = /\bhot\s*[- ]?iron(?:ed|ing)?\b/i.test(text);
    const seamMention = (hotIronMentioned || /\b(?:seams?|seaming)\b/i.test(text)) && /\bcarpet\b/i.test(text);
    const seamStatus = taskActionStatus(text, '(?:carpet\\s+)?seams?|seaming', 'install(?:s|ing)?|repair|replace|seal|hot\\s*[- ]?iron', true);
    const seamRemoval = taskActionStatus(text, '(?:carpet\\s+)?seams?|seaming', 'remove|pull|take\\s+out|tear\\s+out|rip\\s+up');
    const seamNegated = seamStatus.negatedAction || seamStatus.negatedMention;
    if (seamMention && seamStatus.positive && !seamNegated) {
      const length = uniquePositive(quantityMatches(text, '(?:carpet\\s+)?seams?|seaming', LENGTH_UNIT));
      tasks.push({ id: 'carpet-seams', label: hotIronMentioned ? 'Carpet seam work (hot-iron mentioned)' : 'Carpet seam work', explicitLength: length.value, explicitLengthUnit: length.value == null ? '' : 'linear ft', explicitCount: null, explicitCountUnit: '' });
      if (length.conflict || length.negated) ambiguities.push('Carpet seam length is conflicting or negated; quantity left blank for confirmation.');
      else if (length.value == null) ambiguities.push('Seam length is not stated clearly, and no stand-alone seam labor benchmark is available.');
    } else if (seamNegated) ambiguities.push('Carpet seam work is explicitly negated in the message; excluded from pricing and requires confirmation.');
    else if (seamRemoval.positive) ambiguities.push('Carpet seam removal is mentioned; removal is not treated as installation or priced by this parser.');
    else if (seamMention && !seamStatus.positive) ambiguities.push('Carpet seam is mentioned without a clearly associated work verb; no seam labor price is generated.');

    const materialsToFind = [
      { id: 'carpet-pad', label: 'Carpet pad', pattern: /\b(?:carpet\s+)?pad(?:ding)?\b/i, unit: 'sq ft', quantityTarget: '(?:carpet\\s+)?(?:pad|padding)', quantityUnit: AREA_UNIT },
      { id: 'carpet-glue', label: 'Carpet glue', pattern: /\b(?:carpet\s+)?(?:glue|adhesive)\b/i, unit: 'container', quantityTarget: '(?:carpet\\s+)?(?:glue|adhesive)', quantityUnit: '(?:container|bottle|pail|gallon|gal)' },
      { id: 'thinset', label: 'Thinset / tile mortar', pattern: /\b(?:thin\s*set|thinset|mortar)\b/i, unit: 'bag', quantityTarget: '(?:thin\s*set|thinset|mortar)', quantityUnit: 'bags?' },
      { id: 'grout', label: 'Grout', pattern: /\bgrout\b/i, unit: 'bag', quantityTarget: 'grout', quantityUnit: 'bags?' }
    ];
    for (const item of materialsToFind) {
      if (!item.pattern.test(text)) continue;
      let explicitQty = null, qtyConflict = false, qtyNegated = false;
      if (item.id === 'thinset' || item.id === 'grout') {
        const materialPattern = item.id === 'thinset' ? '(?:thin\\s*set|thinset|mortar)' : 'grout';
        const found = quantityMatches(text, materialPattern, 'bags?');
        // “one bag each of thinset and grout” explicitly assigns one bag to both items.
        const each = new RegExp(`${NUMBER}\\s+bags?\\s+each\\s+of\\s+(?:${materialPattern}\\s+and\\s+grout|thin\\s*set\\s+and\\s+grout|grout\\s+and\\s+thin\\s*set)\\b`, 'i').exec(text);
        if (each) found.push({ value: quantity(each[1].replace(/^(?:about|around|approximately|approx\\.?|~)\\s*/i, '')), negated: isNegated(text, each.index) });
        // “one bag each of thinset and grout” is also covered for either material with the shared quantity.
        const sharedEach = new RegExp(`${NUMBER}\\s+bags?\\s+each\\s+of\\s+(?:thin\\s*set|thinset|mortar)\\s+and\\s+grout`, 'i').exec(text);
        if (sharedEach) found.push({ value: quantity(sharedEach[1].replace(/^(?:about|around|approximately|approx\\.?|~)\\s*/i, '')), negated: isNegated(text, sharedEach.index) });
        const uniq = uniquePositive(found); explicitQty = uniq.value; qtyConflict = uniq.conflict; qtyNegated = uniq.negated;
      } else {
        const found = quantityMatches(text, item.quantityTarget, item.quantityUnit);
        const uniq = uniquePositive(found); explicitQty = uniq.value; qtyConflict = uniq.conflict; qtyNegated = uniq.negated;
      }
      const term = item.id === 'carpet-pad' ? '(?:carpet\\s+)?(?:pad|padding)' : item.id === 'carpet-glue' ? '(?:carpet\\s+)?(?:glue|adhesive)' : item.id === 'thinset' ? '(?:thin\\s*set|thinset|mortar)' : 'grout';
      const nearby = text.match(new RegExp(`(?:^|[,;.!?\\n])[^,;.!?\\n]{0,55}\\b${term}\\b[^,;.!?\\n]{0,35}`, 'i'))?.[0] || '';
      let supplyStatus = '';
      const onSite = new RegExp(`\\b${term}\\b[^.;!?\\n]{0,35}\\b(?:on[- ]site|already\\s+(?:there|at\\s+the\\s+job)|at\\s+the\\s+site)\\b|\\b(?:on[- ]site|already\\s+(?:there|at\\s+the\\s+job)|at\\s+the\\s+site)\\b[^.;!?\\n]{0,35}\\b${term}\\b`, 'i');
      if (onSite.test(text)) supplyStatus = 'on-site';
      else if (new RegExp(`\\b(?:owner|customer|client|homeowner)\\s+(?:is\\s+)?(?:supplying|supplies|provided|provides|providing)\\s+[^.;!?\\n]{0,45}\\b${term}\\b|\\b(?:owner|customer|client|homeowner)[’']s[- ]supplied\\s+[^.;!?\\n]{0,20}\\b${term}\\b`, 'i').test(text)) supplyStatus = 'owner-supplied';
      else if (new RegExp(`\\b(?:supplying|supplies|supplied|supply|provided|provides|providing)\\s+[^.;!?\\n]{0,45}\\b${term}\\b`, 'i').test(text)) supplyStatus = 'supply-mentioned';
      materials.push({ id: item.id, label: item.label, explicitQty, unit: item.unit, mentioned: true, supplyStatus });
      if (qtyConflict || qtyNegated) ambiguities.push(`${item.label} quantity is conflicting or negated; quantity left blank for confirmation.`);
      else if (explicitQty == null && (item.id === 'thinset' || item.id === 'grout')) ambiguities.push(`${item.label} is mentioned without a clearly stated bag quantity.`);
    }

    let materialPayer = '';
    const payerPatterns = [
      { re: /\b(?:materials?|supplies)\s+(?:will\s+be\s+|are\s+)?paid\s+by\s+(?:the\s+)?(?:client|customer)\b|\b(?:client|customer)\s+(?:will\s+)?pay(?:s)?\s+for\s+(?:the\s+)?(?:materials?|supplies)\b/i, payer: 'Client' },
      { re: /\b(?:materials?|supplies)\s+(?:will\s+be\s+|are\s+)?paid\s+by\s+(?:the\s+)?partner\b|\bpartner\s+(?:will\s+)?pay(?:s)?\s+for\s+(?:the\s+)?(?:materials?|supplies)\b/i, payer: 'Partner' }
    ];
    for (const pattern of payerPatterns) if (pattern.re.test(text)) { materialPayer = pattern.payer; break; }
    if (!materialPayer && materials.length) ambiguities.push('Materials are mentioned, but who pays for them is not explicit. Supply responsibility does not identify who pays.');
    if (!tasks.length) ambiguities.push('No supported installation task was confidently identified; review and keep the full description as scope.');
    return { text, tasks, materials, ambiguities: [...new Set(ambiguities)], materialPayer };
  }

  const PRICE_REFERENCES = {
    pad: { rate: 0.5, source: 'Angi carpet padding installation labor · $0.50/sq ft low published national reference (not Michigan-specific)', url: 'https://www.angi.com/articles/how-much-is-carpet-padding.htm' }
  };
  const finiteRate = value => value != null && String(value).trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
  function calculatePlanningSubtotal(quantityValue, rateValue) {
    if (quantityValue == null || String(quantityValue).trim() === '' || rateValue == null || String(rateValue).trim() === '') return null;
    const qty = Number(quantityValue), rate = Number(rateValue);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(rate) || rate < 0) return null;
    return Math.round(qty * rate * 100) / 100;
  }
  const fmt = amount => `$${Number(amount).toFixed(2)}`;
  function buildPreliminaryPlan(parsed, inputs = {}) {
    const taskById = Object.fromEntries((parsed?.tasks || []).map(task => [task.id, task]));
    const lines = [];
    const omitted = [];
    for (const [key, taskId, label, measureField, unit, reference] of [
      ['tile', 'tile-install', 'Tile installation labor', 'explicitArea', 'sq ft', inputs.rateDefaults?.tile || null],
      ['pad', 'carpet-pad-install', 'Carpet pad installation labor', 'explicitArea', 'sq ft', PRICE_REFERENCES.pad],
      ['seam', 'carpet-seams', 'Carpet seam labor', 'explicitLength', 'linear ft', null]
    ]) {
      const task = taskById[taskId];
      if (!task) continue;
      const qtyValue = inputs.quantities?.[key] ?? task[measureField] ?? '';
      const defaultRate = finiteRate(reference?.rate);
      const rateValue = Object.hasOwn(inputs.rates || {}, key) ? inputs.rates[key] : defaultRate;
      const qty = qtyValue === '' || qtyValue == null ? null : Number(qtyValue);
      const rate = finiteRate(rateValue);
      const subtotal = calculatePlanningSubtotal(qty, rate);
      const fallbackBasis = reference?.source || (defaultRate == null ? 'no valid workspace default available' : `workspace rate $${defaultRate.toFixed(2)} / ${unit}`);
      const source = rate == null ? '' : defaultRate != null && rate === defaultRate ? String(reference?.source || '') : reference ? `User-entered planning rate; default reference only: ${fallbackBasis}` : 'User-entered planning rate; no sourced stand-alone benchmark.';
      lines.push({ key, label, quantity: Number.isFinite(qty) && qty > 0 ? qty : null, unit, rate: Number.isFinite(rate) && rate >= 0 ? rate : null, subtotal, source, sourceUrl: reference?.url || '' });
      if (subtotal == null && rate == null) omitted.push(`${label}: ${qty == null ? 'quantity unknown and rate unavailable' : 'rate unavailable'}; omitted from subtotal.`);
      else if (subtotal == null && qty == null) omitted.push(`${label}: quantity unknown; rate is available but no subtotal is calculated.`);
      if (key === 'seam' && rate == null) omitted.push(`${label}: no sourced stand-alone rate; omitted from subtotal.`);
    }
    const priced = lines.filter(line => line.subtotal != null);
    const partialSubtotal = priced.length ? Math.round(priced.reduce((sum, line) => sum + line.subtotal, 0) * 100) / 100 : null;
    const materialLines = (parsed?.materials || []).map(item => ({ label: item.label, quantity: item.explicitQty, unit: item.unit, supplyStatus: item.supplyStatus || '' }));
    if (materialLines.length) omitted.push('Materials are recorded as mentioned/supplied, but no material prices are included.');
    if (parsed?.tasks?.some(task => task.id === 'tile-install' && task.explicitCount != null)) omitted.push('Tile piece count is retained as a measurement note only; not converted to floor area or priced separately.');
    omitted.push('Subtotal is labor-only and partial; unknown scope, materials, site conditions, tax, and any unpriced work are excluded.');
    return { status: 'preliminary-partial', lines, materials: materialLines, omitted: [...new Set(omitted)], partialSubtotal, sources: lines.filter(line => line.source).map(line => ({ label: line.source, url: line.sourceUrl })) };
  }
  function formatPreliminaryNotes(parsed, plan) {
    const measurements = [];
    for (const task of parsed.tasks) {
      if (task.id === 'tile-install') {
        const line = plan.lines.find(item => item.key === 'tile');
        if (task.explicitArea != null && line?.quantity != null && line.quantity !== task.explicitArea) measurements.push(`Tile area in scope: ${task.explicitArea} sq ft (explicitly stated); reviewed pricing quantity: ${line.quantity} sq ft (used in math).`);
        else if (task.explicitArea != null) measurements.push(`Tile installation area: ${task.explicitArea} sq ft (explicitly stated).`);
        else if (line?.quantity != null) measurements.push(`Tile installation area: ${line.quantity} sq ft (reviewed/entered).`);
        if (task.explicitCount != null) measurements.push(`Tile piece count: ${task.explicitCount} tiles (not an area measurement).`);
      }
      if (task.id === 'carpet-pad-install') {
        const line = plan.lines.find(item => item.key === 'pad');
        if (task.explicitArea != null && line?.quantity != null && line.quantity !== task.explicitArea) measurements.push(`Carpet pad area in scope: ${task.explicitArea} sq ft (explicitly stated); reviewed pricing quantity: ${line.quantity} sq ft (used in math).`);
        else if (task.explicitArea != null) measurements.push(`Carpet pad area: ${task.explicitArea} sq ft (explicitly stated).`);
        else if (line?.quantity != null) measurements.push(`Carpet pad area: ${line.quantity} sq ft (reviewed/entered).`);
      }
      if (task.id === 'carpet-seams') {
        const line = plan.lines.find(item => item.key === 'seam');
        if (task.explicitLength != null && line?.quantity != null && line.quantity !== task.explicitLength) measurements.push(`Carpet seam length in scope: ${task.explicitLength} linear ft (explicitly stated); reviewed pricing quantity: ${line.quantity} linear ft (used in math).`);
        else if (task.explicitLength != null) measurements.push(`Carpet seam length: ${task.explicitLength} linear ft (explicitly stated).`);
        else if (line?.quantity != null) measurements.push(`Carpet seam length: ${line.quantity} linear ft (reviewed/entered).`);
        else measurements.push('Carpet seam length: unknown / omitted.');
      }
    }
    const materials = plan.materials.map(item => `${item.label}: ${item.quantity == null ? 'quantity not stated' : `${item.quantity} ${item.unit}`}${item.supplyStatus ? `; ${item.supplyStatus}` : ''}.`);
    const negatedFlags = (parsed?.ambiguities || []).filter(item => /explicitly negated/i.test(item));
    const priceLines = plan.lines.map(line => {
      const qty = line.quantity == null ? 'quantity blank' : `${line.quantity} ${line.unit}`;
      if (line.subtotal == null && line.rate == null) return `${line.label}: ${qty}; rate unavailable; omitted.`;
      if (line.subtotal == null) return `${line.label}: ${qty}; rate ${fmt(line.rate)} / ${line.unit}; subtotal unavailable because quantity is unknown. Basis: ${line.source}.`;
      return `${line.label}: ${qty} × ${fmt(line.rate)} / ${line.unit} = ${fmt(line.subtotal)}. Basis: ${line.source}. ${line.sourceUrl}`;
    });
    return [
      'INTERNAL PRELIMINARY PRICING BREAKDOWN — editable planning only; not agreed, approved, or a contract price.',
      measurements.length ? `Known measurements: ${measurements.join(' ')}` : 'Known measurements: none extracted; confirm before pricing.',
      ...(negatedFlags.length ? [`Scope confirmation required: ${negatedFlags.join(' ')}`] : []),
      materials.length ? `Materials mentioned / supply status: ${materials.join(' ')}` : 'Materials: none extracted.',
      'Preliminary labor line items:',
      ...(priceLines.length ? priceLines : ['No applicable labor line items identified.']),
      `Partial labor subtotal: ${plan.partialSubtotal == null ? 'unavailable' : `${fmt(plan.partialSubtotal)} (partial; labor only)`}.`,
      `Omitted / unknown: ${plan.omitted.join(' ')}`
    ].join('\n');
  }

  function buildProjectDraft({ id, title, scope, materialPayer = '', parsed, planning = {} } = {}) {
    const cleanTitle = String(title ?? '').trim();
    const exactScope = String(scope ?? '');
    if (!cleanTitle) throw new Error('A project name is required.');
    if (!exactScope.trim()) throw new Error('A reviewed job description is required.');
    if (!['', 'Client', 'Partner'].includes(materialPayer)) throw new Error('Choose a supported material payer or leave it unset.');
    const review = parsed || parseJobDescription(exactScope);
    const plan = buildPreliminaryPlan(review, planning);
    return {
      id: String(id || ''), title: cleanTitle, clientId: '', clientName: '', town: '', address: '',
      status: 'Lead', floorType: '', area: 0, plannedDate: '', partnerId: '', materialPayer,
      conditions: formatPreliminaryNotes(review, plan), scope: exactScope, rooms: [], estimates: [], photos: { before: [], after: [] },
      installChecklist: {}, workLog: [], nextActionDate: '', nextAction: ''
    };
  }

  return { parseJobDescription, calculatePlanningSubtotal, buildPreliminaryPlan, formatPreliminaryNotes, buildProjectDraft, PRICE_REFERENCES };
});
