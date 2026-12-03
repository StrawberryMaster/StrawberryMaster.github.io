document.addEventListener('DOMContentLoaded', () => {
  const searchInput = document.getElementById('search-input');
  const storyCards = document.querySelectorAll('.story-card');
  const noResults = document.getElementById('no-results');
  const storyGrid = document.querySelector('.story-grid');
  const clearButton = document.getElementById('clear-search-btn');

  if (!searchInput || !storyGrid || !storyCards.length) return;

  // extra styles
  if (!document.getElementById('teahouse-search-styles')) {
    const style = document.createElement('style');
    style.id = 'teahouse-search-styles';
    style.textContent = `
      mark.teahouse-match {
        background-color: color-mix(in srgb, var(--accent-color), transparent 72%);
        color: var(--text-color);
        padding: 0 .1rem;
        border-radius: .1rem;
        border-bottom: .1rem solid var(--accent-color);
      }
      .search-status-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: .5rem;
        margin: .75rem 0 1rem;
        font-size: .9em;
        min-height: 1.4em;
      }
      .search-status-bar.hidden,
      .search-chips.hidden {
        display: none;
      }
      .search-note {
        color: var(--accent-color);
        font-style: italic;
      }
      .search-chips {
        margin: .75rem 0 1.25rem;
      }
      .search-chips-label {
        color: var(--accent-color);
        font-weight: bold;
        margin-right: .25rem;
      }
      .search-shortcut-hint {
        margin-left: auto;
        font-size: .9em;
        opacity: .75;
      }
      .search-shortcut-hint kbd {
        border: .1rem solid var(--accent-color);
        border-radius: .2rem;
        padding: 0 .3rem;
        font-family: inherit;
        font-size: .9em;
        color: var(--accent-color);
      }
      .no-results-actions {
        margin-top: .75rem;
        display: flex;
        flex-wrap: wrap;
        gap: .5rem;
        align-items: center;
      }
    `;
    document.head.appendChild(style);
  }

  // UI elements
  const searchContainer = searchInput.closest('.search-container') || searchInput.parentElement;

  const chipsBar = document.createElement('div');
  chipsBar.className = 'filter-bar search-chips';
  chipsBar.setAttribute('aria-label', 'Quick search suggestions');

  const statusBar = document.createElement('div');
  statusBar.className = 'search-status-bar hidden';
  statusBar.setAttribute('role', 'status');
  statusBar.setAttribute('aria-live', 'polite');

  searchContainer.insertAdjacentElement('afterend', statusBar);
  searchContainer.insertAdjacentElement('afterend', chipsBar);

  // text normalization, tokenization & fuzzy distance
  function normalizeText(text) {
    return (text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[’'`´]/g, '')
      .replace(/[—–]/g, ' ');
  }

  function squashRepeats(word) {
    // collapses consecutive duplicate characters
    return word.replace(/(.)\1+/g, '$1');
  }

  function tokenize(normalized) {
    if (!normalized) return [];
    const tokens = [];
    // split on non-alphanumeric boundaries, also keep joined versions of hyphenated/slashed words
    const rawChunks = normalized.split(/\s+/).filter(Boolean);
    for (const chunk of rawChunks) {
      const subParts = chunk.split(/[^a-z0-9]+/).filter(Boolean);
      for (const part of subParts) {
        tokens.push(part);
      }
      // keep compound form
      if (subParts.length > 1) {
        tokens.push(subParts.join(''));
      }
    }
    return [...new Set(tokens)];
  }

  // restricted Damerau-Levenshtein
  function damerauLevenshtein(a, b, maxDist = 2) {
    const lenA = a.length;
    const lenB = b.length;
    if (Math.abs(lenA - lenB) > maxDist) return maxDist + 1;
    if (a === b) return 0;
    if (lenA === 0) return lenB;
    if (lenB === 0) return lenA;

    const dp = Array.from({ length: lenA + 1 }, () => new Int16Array(lenB + 1));
    for (let i = 0; i <= lenA; i++) dp[i][0] = i;
    for (let j = 0; j <= lenB; j++) dp[0][j] = j;

    for (let i = 1; i <= lenA; i++) {
      for (let j = 1; j <= lenB; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let val = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + cost
        );
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          val = Math.min(val, dp[i - 2][j - 2] + cost);
        }
        dp[i][j] = val;
      }
    }
    return dp[lenA][lenB];
  }

  function getCleanTextExcluding(rootEl, excludeSelector) {
    if (!rootEl) return '';
    const clone = rootEl.cloneNode(true);
    if (excludeSelector) {
      clone.querySelectorAll(excludeSelector).forEach(el => el.remove());
    }
    return clone.textContent || '';
  }

  // pre-index all story cards with weighted fields
  const searchableCards = Array.from(storyCards).map((card, index) => {
    const titleEl = card.querySelector('.story-title');
    const metaEl = card.querySelector('.story-meta');
    const paragraphEls = Array.from(card.querySelectorAll('p'));
    const soundtrackEl = card.querySelector('.soundtrack');

    const titleRaw = titleEl?.textContent || '';
    const metaRaw = metaEl?.textContent || '';

    // extract description text from ALL <p> elements, keeping tooltip text separate
    const descRaw = paragraphEls
      .map(p => getCleanTextExcluding(p, '.mytooltiptext, .tooltip-text'))
      .join(' ');

    const tooltipRaw = Array.from(card.querySelectorAll('.mytooltiptext, .tooltip-text'))
      .map(el => el.textContent || '')
      .join(' ');

    const linksRaw = Array.from(card.querySelectorAll('a'))
      .map(a => a.textContent || '')
      .join(' ');

    const soundtrackRaw = soundtrackEl
      ? getCleanTextExcluding(soundtrackEl, '.tooltip-text')
      : '';

    const titleNorm = normalizeText(titleRaw);
    const metaNorm = normalizeText(metaRaw);
    const descNorm = normalizeText(descRaw);
    const extraNorm = normalizeText(`${linksRaw} ${soundtrackRaw} ${tooltipRaw}`);

    // split bilingual/parenthetical titles
    const titleSegments = titleRaw
      .split(/[()\/]/)
      .map(s => normalizeText(s).trim())
      .filter(Boolean);

    // split meta segments like "Original Story | Political Drama"
    const metaSegments = metaRaw
      .split('|')
      .map(s => normalizeText(s).trim())
      .filter(Boolean);

    const makeField = (norm) => {
      const tokens = tokenize(norm);
      return {
        norm,
        squashedNorm: squashRepeats(norm),
        tokens,
        squashedMap: tokens.reduce((map, tok) => {
          const sq = squashRepeats(tok);
          if (!map.has(sq)) map.set(sq, tok);
          return map;
        }, new Map())
      };
    };

    return {
      index,
      element: card,
      titleRaw,
      titleSegments,
      metaSegments,
      fields: {
        title: makeField(titleNorm),
        meta: makeField(metaNorm),
        desc: makeField(descNorm),
        extra: makeField(extraNorm)
      },
      allNorm: `${titleNorm} ${metaNorm} ${descNorm} ${extraNorm}`
    };
  });

  // build quick-filter chips dynamically from recurring/interesting tags
  function populateQuickChips() {
    const tagCounts = new Map();
    searchableCards.forEach(c => {
      c.metaSegments.forEach(seg => {
        if (seg && seg !== 'story') {
          tagCounts.set(seg, (tagCounts.get(seg) || 0) + 1);
        }
      });
    });

    const suggestions = [
      { label: 'Original Story', query: 'original story' },
      { label: 'Political Drama', query: 'political drama' },
      { label: 'Experimental', query: 'experimental' },
      { label: 'Bully', query: 'bully' },
      { label: 'The Simpsons', query: 'simpsons' },
      { label: 'TazerCraft', query: 'tazercraft' },
      { label: '🎵 Soundtrack', query: 'soundtrack' }
    ].filter(item =>
      searchableCards.some(c => c.allNorm.includes(normalizeText(item.query)))
    );

    chipsBar.innerHTML = '';
    const label = document.createElement('span');
    label.className = 'search-chips-label';
    label.textContent = 'Quick filters:';
    chipsBar.appendChild(label);

    suggestions.forEach(({ label: text, query }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-btn';
      btn.textContent = text;
      btn.addEventListener('click', () => {
        searchInput.value = query;
        updateClearButton();
        filterStories();
        searchInput.focus();
      });
      chipsBar.appendChild(btn);
    });

    const hint = document.createElement('span');
    hint.className = 'search-shortcut-hint';
    hint.innerHTML = 'Tip: press <kbd>/</kbd> to search, <kbd>-word</kbd> to exclude';
    chipsBar.appendChild(hint);
  }

  populateQuickChips();

  // smart query parser
  function parseQuery(rawQuery) {
    const tokens = [];
    const regex = /(-?"[^"]+"|-?\S+)/g;
    let match;
    while ((match = regex.exec(rawQuery)) !== null) {
      tokens.push(match[1]);
    }

    const terms = [];
    const phrases = [];
    const negations = [];

    for (let tok of tokens) {
      let isNegated = false;
      if (tok.startsWith('-')) {
        isNegated = true;
        tok = tok.slice(1);
      }
      if (!tok) continue;

      if (tok.startsWith('"') && tok.endsWith('"') && tok.length >= 2) {
        const phraseNorm = normalizeText(tok.slice(1, -1)).trim();
        if (!phraseNorm) continue;
        if (isNegated) negations.push(phraseNorm);
        else phrases.push(phraseNorm);
        continue;
      }

      // support optional field prefixes
      let field = null;
      const prefixMatch = tok.match(/^(title|meta|fandom|tag|desc):(.+)$/i);
      if (prefixMatch && !isNegated) {
        const rawField = prefixMatch[1].toLowerCase();
        field = (rawField === 'fandom' || rawField === 'tag') ? 'meta' : rawField;
        tok = prefixMatch[2];
      }

      const norm = normalizeText(tok).replace(/[^a-z0-9]/g, '');
      if (!norm) continue;

      if (isNegated) {
        negations.push(norm);
      } else {
        terms.push({
          raw: tok,
          norm,
          squashed: squashRepeats(norm),
          field
        });
      }
    }

    return { terms, phrases, negations };
  }

  // scoring engine
  const FIELD_WEIGHTS = {
    title: 10.0,
    meta: 5.5,
    desc: 1.4,
    extra: 0.7
  };

  function scoreTermInField(term, fieldData) {
    const q = term.norm;
    const qSq = term.squashed;
    let bestScore = 0;
    let matchedToken = null;
    let correction = null;

    // exact token match
    if (fieldData.tokens.includes(q)) {
      return { score: 12, matchedToken: q, correction: null };
    }

    // squashed token match
    if (q.length >= 3 && fieldData.squashedMap.has(qSq)) {
      const target = fieldData.squashedMap.get(qSq);
      return {
        score: 10.5,
        matchedToken: target,
        correction: target !== q ? { from: term.raw, to: target } : null
      };
    }

    // token prefix match
    for (const tok of fieldData.tokens) {
      if (tok.startsWith(q)) {
        const coverage = q.length / tok.length;
        const s = 6 + 4 * coverage;
        if (s > bestScore) {
          bestScore = s;
          matchedToken = tok;
        }
      }
    }
    if (bestScore > 0) {
      return { score: bestScore, matchedToken, correction: null };
    }

    // for 3+ char queries, allow substring inside token
    if (q.length >= 3) {
      for (const tok of fieldData.tokens) {
        if (tok.includes(q)) {
          const s = 3.5 + 2 * (q.length / tok.length);
          if (s > bestScore) {
            bestScore = s;
            matchedToken = tok;
          }
        }
      }
      if (bestScore > 0) {
        return { score: bestScore, matchedToken, correction: null };
      }
    }

    // fuzzy Damerau-Levenshtein match for terms >= 4 chars
    if (q.length >= 4) {
      const maxDist = q.length >= 7 ? 2 : 1;
      let bestDist = maxDist + 1;
      for (const tok of fieldData.tokens) {
        if (tok.length < 3) continue;
        const dist = damerauLevenshtein(q, tok, maxDist);
        if (dist <= maxDist && dist < bestDist) {
          bestDist = dist;
          matchedToken = tok;
          correction = { from: term.raw, to: tok };
        }
      }
      if (bestDist <= maxDist) {
        bestScore = bestDist === 1 ? 7.0 : 5.0;
        return { score: bestScore, matchedToken, correction };
      }

      // fuzzy match against squashed tokens too
      if (qSq.length >= 4) {
        for (const [sqTok, originalTok] of fieldData.squashedMap.entries()) {
          const dist = damerauLevenshtein(qSq, sqTok, 1);
          if (dist <= 1) {
            return {
              score: 5.5,
              matchedToken: originalTok,
              correction: { from: term.raw, to: originalTok }
            };
          }
        }
      }
    }

    return { score: 0, matchedToken: null, correction: null };
  }

  function evaluateCard(card, parsed, rawNorm) {
    // check negations first
    for (const neg of parsed.negations) {
      if (card.allNorm.includes(neg)) return null;
    }

    // check required exact phrases
    for (const phrase of parsed.phrases) {
      if (!card.allNorm.includes(phrase)) return null;
    }

    let totalScore = 0;
    let matchedTermsCount = 0;
    const matchedWords = new Set();
    const corrections = [];

    // phrase bonuses
    for (const phrase of parsed.phrases) {
      if (card.fields.title.norm.includes(phrase)) totalScore += 180;
      else if (card.fields.meta.norm.includes(phrase)) totalScore += 90;
      else totalScore += 35;
      matchedWords.add(phrase);
    }

    // whole-query bonuses (exact title, prefix title, squashed title)
    if (rawNorm) {
      const rawSquashed = squashRepeats(rawNorm);
      if (card.titleSegments.includes(rawNorm) || card.fields.title.norm === rawNorm) {
        totalScore += 320;
      } else if (card.titleSegments.some(seg => seg.startsWith(rawNorm))) {
        totalScore += 140;
      } else if (card.fields.title.norm.includes(rawNorm)) {
        totalScore += 100;
      } else if (rawSquashed.length >= 4 && card.fields.title.squashedNorm.includes(rawSquashed)) {
        totalScore += 90;
      }

      if (card.metaSegments.includes(rawNorm)) {
        totalScore += 110;
      }
    }

    // score each individual query term
    const fieldKeys = ['title', 'meta', 'desc', 'extra'];
    for (const term of parsed.terms) {
      const allowedFields = term.field ? [term.field] : fieldKeys;
      let termBestWeighted = 0;
      let termMatched = false;
      let termCorrection = null;

      for (const fKey of allowedFields) {
        const res = scoreTermInField(term, card.fields[fKey]);
        if (res.score > 0) {
          termMatched = true;
          if (res.matchedToken) matchedWords.add(res.matchedToken);

          const weighted = res.score * FIELD_WEIGHTS[fKey];
          if (weighted > termBestWeighted) {
            termBestWeighted = weighted;
            termCorrection = res.correction;
          }
          // bonus if term matches at the very start of the title
          if (fKey === 'title' && card.fields.title.norm.startsWith(term.norm)) {
            totalScore += 35;
          }
        }
      }

      if (termMatched) {
        matchedTermsCount++;
        totalScore += termBestWeighted;
        if (termCorrection) corrections.push(termCorrection);
      }
    }

    // proximity bonus if multiple terms appear near each other in title
    if (parsed.terms.length > 1 && matchedTermsCount === parsed.terms.length) {
      const titleHitCount = parsed.terms.filter(t => scoreTermInField(t, card.fields.title).score > 0).length;
      if (titleHitCount >= 2) {
        totalScore += titleHitCount * 45;
      }
    }

    return {
      card,
      score: totalScore,
      matchedTermsCount,
      allTermsMatched: matchedTermsCount === parsed.terms.length,
      matchedWords: Array.from(matchedWords),
      corrections
    };
  }

  // DOM highlighting
  function clearHighlights(cardEl) {
    const marks = cardEl.querySelectorAll('mark.teahouse-match');
    if (!marks.length) return;
    marks.forEach(mark => {
      const parent = mark.parentNode;
      if (parent) {
        parent.replaceChild(document.createTextNode(mark.textContent), mark);
        parent.normalize();
      }
    });
  }

  // builds a diacritic-insensitive regex & maps normalized match positions back to original text
  function applyHighlights(cardEl, wordsToHighlight) {
    clearHighlights(cardEl);
    if (!wordsToHighlight.length) return;

    const cleanWords = [...new Set(
      wordsToHighlight
        .map(w => w.trim())
        .filter(w => w.length >= 2)
    )].sort((a, b) => b.length - a.length);

    if (!cleanWords.length) return;

    const targets = [
      cardEl.querySelector('.story-title'),
      cardEl.querySelector('.story-meta'),
      ...cardEl.querySelectorAll('p')
    ].filter(Boolean);

    const escaped = cleanWords.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`(${escaped.join('|')})`, 'gi');

    for (const target of targets) {
      const walker = document.createTreeWalker(
        target,
        NodeFilter.SHOW_TEXT,
        {
          acceptNode(node) {
            if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
            if (node.parentElement?.closest('.mytooltiptext, .tooltip-text, mark.teahouse-match')) {
              return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
          }
        }
      );

      const textNodes = [];
      let current;
      while ((current = walker.nextNode())) textNodes.push(current);

      for (const textNode of textNodes) {
        const original = textNode.nodeValue;
        // map normalized characters back to original string indices
        const normChars = [];
        const origStartIdx = [];
        const origEndIdx = [];

        for (let i = 0; i < original.length; ) {
          const cp = original.codePointAt(i);
          const ch = String.fromCodePoint(cp);
          const chLen = ch.length;
          const decomp = ch.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

          for (let k = 0; k < decomp.length; k++) {
            const dc = decomp[k];
            if (/[’'`´]/.test(dc)) continue; // skipped in normalization
            normChars.push(dc === '—' || dc === '–' ? ' ' : dc);
            origStartIdx.push(i);
            origEndIdx.push(i + chLen);
          }
          i += chLen;
        }

        const normStr = normChars.join('');
        regex.lastIndex = 0;
        const ranges = [];
        let m;
        while ((m = regex.exec(normStr)) !== null) {
          const start = origStartIdx[m.index];
          const end = origEndIdx[m.index + m[0].length - 1];
          // for 2-char queries, only highlight at word boundaries
          if (m[0].length <= 2) {
            const prevChar = start > 0 ? original[start - 1] : ' ';
            if (/[a-zA-Z0-9\u00C0-\u024F]/.test(prevChar)) continue;
          }
          ranges.push([start, end]);
        }

        if (!ranges.length) continue;

        const frag = document.createDocumentFragment();
        let cursor = 0;
        for (const [start, end] of ranges) {
          if (start < cursor) continue;
          if (start > cursor) {
            frag.appendChild(document.createTextNode(original.slice(cursor, start)));
          }
          const mark = document.createElement('mark');
          mark.className = 'teahouse-match';
          mark.textContent = original.slice(start, end);
          frag.appendChild(mark);
          cursor = end;
        }
        if (cursor < original.length) {
          frag.appendChild(document.createTextNode(original.slice(cursor)));
        }
        textNode.parentNode.replaceChild(frag, textNode);
      }
    }
  }

  // main filter
  function debounce(func, delay) {
    let timeout;
    const debounced = function (...args) {
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(this, args), delay);
    };
    debounced.cancel = () => clearTimeout(timeout);
    return debounced;
  }

  function updateClearButton() {
    if (clearButton) {
      clearButton.classList.toggle('hidden', !searchInput.value.trim());
    }
  }

  function syncUrlQuery(rawQuery) {
    try {
      const url = new URL(window.location.href);
      if (rawQuery) url.searchParams.set('q', rawQuery);
      else url.searchParams.delete('q');
      window.history.replaceState({}, '', url);
    } catch {
      // ignore if running under file:// or restricted environment
    }
  }

  function reorderGridIfNeeded(orderedCards) {
    const currentOrder = Array.from(storyGrid.children);
    const changed = orderedCards.some((cardEl, idx) => currentOrder[idx] !== cardEl);
    if (!changed) return;
    const frag = document.createDocumentFragment();
    orderedCards.forEach(cardEl => frag.appendChild(cardEl));
    storyGrid.appendChild(frag);
  }

  function renderNoResults(rawQuery) {
    if (!noResults) return;
    noResults.style.display = 'block';
    noResults.innerHTML = '';

    const msg = document.createElement('p');
    msg.textContent = `No stories found matching “${rawQuery}”.`;
    noResults.appendChild(msg);

    const actions = document.createElement('div');
    actions.className = 'no-results-actions';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'filter-btn';
    resetBtn.textContent = 'Clear search';
    resetBtn.addEventListener('click', () => {
      resetSearch();
      searchInput.focus();
    });
    actions.appendChild(resetBtn);

    ['Original Story', 'Bully', 'The Simpsons', 'TazerCraft'].forEach(label => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'filter-btn';
      chip.textContent = `Try “${label}”`;
      chip.addEventListener('click', () => {
        searchInput.value = label.toLowerCase();
        updateClearButton();
        filterStories();
        searchInput.focus();
      });
      actions.appendChild(chip);
    });

    noResults.appendChild(actions);
  }

  function filterStories() {
    const rawQuery = searchInput.value.trim();
    syncUrlQuery(rawQuery);

    if (!rawQuery) {
      requestAnimationFrame(() => {
        storyGrid.classList.remove('filtered');
        chipsBar.classList.remove('hidden');
        statusBar.classList.add('hidden');
        statusBar.innerHTML = '';

        const originalOrder = [...searchableCards]
          .sort((a, b) => a.index - b.index)
          .map(c => c.element);

        searchableCards.forEach(({ element }) => {
          element.classList.remove('hidden');
          clearHighlights(element);
        });
        reorderGridIfNeeded(originalOrder);

        if (noResults) noResults.style.display = 'none';
      });
      return;
    }

    const parsed = parseQuery(rawQuery);
    const rawNorm = normalizeText(rawQuery).trim();

    // if user typed only punctuation/empty operators, show all
    if (!parsed.terms.length && !parsed.phrases.length && !parsed.negations.length) {
      filterStoriesEmptyFallback();
      return;
    }

    const evaluated = searchableCards
      .map(card => evaluateCard(card, parsed, rawNorm))
      .filter(Boolean);

    // Strict matches = all terms matched
    let matches = evaluated.filter(res => res.allTermsMatched && res.score > 0);
    let isRelaxedFallback = false;

    // if multi-term strict search gives 0 hits, show closest partial matches
    if (matches.length === 0 && parsed.terms.length > 1) {
      matches = evaluated.filter(res => res.matchedTermsCount > 0 && res.score > 0);
      isRelaxedFallback = matches.length > 0;
    }

    // sort by relevance score desc, then original order asc
    matches.sort((a, b) => {
      if (isRelaxedFallback && b.matchedTermsCount !== a.matchedTermsCount) {
        return b.matchedTermsCount - a.matchedTermsCount;
      }
      if (Math.abs(b.score - a.score) > 0.01) {
        return b.score - a.score;
      }
      return a.card.index - b.card.index;
    });

    const matchedSet = new Set(matches.map(m => m.card.element));
    const hiddenCards = searchableCards
      .filter(c => !matchedSet.has(c.element))
      .map(c => c.element);

    // collect top typo corrections to display cleanly
    const uniqueCorrections = [];
    const seenCorr = new Set();
    for (const m of matches.slice(0, 3)) {
      for (const corr of m.corrections) {
        const key = `${corr.from.toLowerCase()}->${corr.to}`;
        if (!seenCorr.has(key) && corr.from.toLowerCase() !== corr.to) {
          seenCorr.add(key);
          uniqueCorrections.push(corr);
        }
      }
    }

    requestAnimationFrame(() => {
      storyGrid.classList.add('filtered');
      chipsBar.classList.add('hidden');

      matches.forEach(({ card, matchedWords }) => {
        card.element.classList.remove('hidden');
        const termsForHighlight = [
          ...parsed.terms.map(t => t.norm),
          ...matchedWords
        ];
        applyHighlights(card.element, termsForHighlight);
      });

      hiddenCards.forEach(el => {
        el.classList.add('hidden');
        clearHighlights(el);
      });

      // Reorder visible matches by relevance at the top of the grid
      reorderGridIfNeeded([...matches.map(m => m.card.element), ...hiddenCards]);

      // update status bar
      statusBar.classList.remove('hidden');
      statusBar.innerHTML = '';

      const countSpan = document.createElement('span');
      const noun = matches.length === 1 ? 'story' : 'stories';
      countSpan.textContent = isRelaxedFallback
        ? `No exact match for all words — showing ${matches.length} closest ${noun}`
        : `Showing ${matches.length} of ${searchableCards.length} ${noun} (sorted by relevance)`;
      statusBar.appendChild(countSpan);

      if (uniqueCorrections.length) {
        const note = document.createElement('span');
        note.className = 'search-note';
        const corrText = uniqueCorrections
          .slice(0, 2)
          .map(c => `“${c.from}” → “${c.to}”`)
          .join(', ');
        note.textContent = `· Matched ${corrText}`;
        statusBar.appendChild(note);
      }

      if (matches.length === 0) {
        renderNoResults(rawQuery);
      } else if (noResults) {
        noResults.style.display = 'none';
      }
    });
  }

  function filterStoriesEmptyFallback() {
    searchableCards.forEach(({ element }) => {
      element.classList.remove('hidden');
      clearHighlights(element);
    });
    if (noResults) noResults.style.display = 'none';
    statusBar.classList.add('hidden');
    chipsBar.classList.remove('hidden');
  }

  const debouncedFilter = debounce(filterStories, 75);

  function resetSearch() {
    debouncedFilter.cancel();
    searchInput.value = '';
    updateClearButton();
    filterStories();
  }

  // event listeners & initialization
  searchInput.addEventListener('input', () => {
    updateClearButton();
    debouncedFilter();
  });

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (searchInput.value) {
        resetSearch();
      } else {
        searchInput.blur();
      }
    }
  });

  // press '/' anywhere outside form fields to focus search
  document.addEventListener('keydown', (e) => {
    if (
      e.key === '/' &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      document.activeElement !== searchInput &&
      !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')
    ) {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
  });

  if (clearButton) {
    clearButton.addEventListener('click', () => {
      resetSearch();
      searchInput.focus();
    });
  }

  // restore search from URL query param (?q=...) if present
  try {
    const initialQ = new URLSearchParams(window.location.search).get('q');
    if (initialQ && !searchInput.value) {
      searchInput.value = initialQ;
    }
  } catch {
    // ignore URL errors
  }

  updateClearButton();
  filterStories();
});
