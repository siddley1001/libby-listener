(() => {
  const speech = window.speechSynthesis;
  if (!speech) return;

  const articleSelector = 'article.read-from-here-selectable';
  const blockSelector = 'h1,h2,h3,h4,h5,h6,p,li';
  const panel = document.createElement('div');
  panel.id = 'libby-listener-panel';
  const shadow = panel.attachShadow({ mode: 'closed' });

  function element(tag, parent, text = '') {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  }

  element('style', shadow, `
    :host { display: block; flex: none; min-width: 0; color-scheme: dark; }
    .dock { background: #172537; color: #eef5ff; border-bottom: 1px solid #3a5069; font: 14px/1.4 system-ui, sans-serif; }
    .bar, .options { box-sizing: border-box; width: min(100%, 1080px); margin: auto; padding: 8px 18px; }
    .bar { display: grid; grid-template-columns: auto auto minmax(120px, 1fr) auto auto;
      grid-template-areas: 'transport speed seek stats settings'; align-items: center; gap: 14px; }
    .transport { grid-area: transport; display: flex; gap: 7px; }
    button, select { box-sizing: border-box; min-height: 36px; border: 1px solid #4b6582; border-radius: 8px;
      background: #24374d; color: #eef5ff; font: inherit; }
    button { cursor: pointer; }
    button:hover:not(:disabled), select:hover { background: #324b67; }
    button:disabled { opacity: .45; cursor: default; }
    :focus-visible { outline: 2px solid #bfddff; outline-offset: 2px; }
    .icon-button { width: 38px; padding: 0; display: grid; place-items: center; }
    .primary { background: #a9cffb; color: #10253a; border-color: #a9cffb; border-radius: 50%; }
    .primary:hover:not(:disabled) { background: #c7e2ff; }
    .icon { display: block; }
    .icon.play { width: 0; height: 0; border: 7px solid transparent; border-left: 11px solid currentColor;
      border-right: 0; margin-left: 3px; }
    .icon.pause { width: 12px; height: 13px; box-sizing: border-box;
      border-left: 4px solid currentColor; border-right: 4px solid currentColor; }
    .icon.stop { width: 10px; height: 10px; border-radius: 1px; background: currentColor; }
    .speed { grid-area: speed; display: flex; align-items: center; gap: 6px; font-size: 12px; color: #c5d5e8; }
    select { min-width: 64px; padding: 0 6px; }
    .seek { grid-area: seek; min-width: 0; }
    .seek span { display: block; font-size: 11px; color: #c5d5e8; }
    input[type=range] { box-sizing: border-box; display: block; width: 100%; height: 18px;
      margin: 2px 0 0; accent-color: #a9cffb; }
    .stats { grid-area: stats; display: grid; justify-items: end; gap: 1px; font-variant-numeric: tabular-nums; }
    .stats span { font-size: 12px; white-space: nowrap; }
    .stats span + span { font-size: 11px; color: #b6c7dc; }
    .settings { grid-area: settings; padding: 0 9px; font-size: 12px; }
    .options { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; border-top: 1px solid #3a5069; }
    .options label { display: flex; align-items: center; gap: 5px; font-size: 12px; }
    .options select { min-width: 0; max-width: min(245px, 66vw); }
    .options button { padding: 0 8px; font-size: 12px; }
    .status { width: min(100%, 1080px); box-sizing: border-box; margin: 0 auto; padding: 0 18px 7px;
      color: #d0dded; font-size: 12px; }
    .status:empty { padding: 0; }
    [hidden] { display: none !important; }
    @media (max-width: 650px) {
      .bar { grid-template-columns: auto auto 1fr auto;
        grid-template-areas: 'transport speed . settings' 'seek seek seek stats';
        gap: 6px 10px; padding: 7px 12px; }
      .options, .status { padding-inline: 12px; }
    }
    @media (max-width: 360px) {
      .speed span { display: none; }
      .bar { gap: 5px 7px; }
      .icon-button { width: 35px; min-height: 35px; }
    }
  `);
  const player = element('section', shadow);
  player.className = 'dock';
  player.setAttribute('aria-label', 'Libby Listener playback');
  const controls = element('div', player);
  controls.className = 'bar';
  const buttons = element('div', controls);
  buttons.className = 'transport';
  const play = element('button', buttons);
  play.type = 'button';
  play.className = 'icon-button primary';
  play.setAttribute('aria-label', 'Play');
  play.title = 'Play';
  const playIcon = element('span', play);
  playIcon.className = 'icon play';
  playIcon.setAttribute('aria-hidden', 'true');
  const stop = element('button', buttons);
  stop.type = 'button';
  stop.className = 'icon-button';
  stop.setAttribute('aria-label', 'Stop');
  stop.title = 'Stop';
  stop.disabled = true;
  const stopIcon = element('span', stop);
  stopIcon.className = 'icon stop';
  stopIcon.setAttribute('aria-hidden', 'true');
  const speedLabel = element('label', controls);
  speedLabel.className = 'speed';
  element('span', speedLabel, 'Speed');
  const speed = element('select', speedLabel);
  speed.setAttribute('aria-label', 'Playback speed');
  for (let tenth = 5; tenth <= 20; tenth += 1) {
    const rate = String(tenth / 10);
    speed.append(new Option(rate + '×', rate, false, tenth === 13));
  }
  const seekLabel = element('label', controls);
  seekLabel.className = 'seek';
  const position = element('span', seekLabel);
  const seek = element('input', seekLabel);
  seek.type = 'range';
  seek.setAttribute('aria-label', 'Position in this part');
  seek.min = '1';
  seek.max = '1';
  seek.value = '1';
  seek.disabled = true;
  const metrics = element('div', controls);
  metrics.className = 'stats';
  const remaining = element('span', metrics);
  remaining.setAttribute('aria-label', 'Estimated time remaining in this part');
  const readingPace = element('span', metrics);
  const settingsToggle = element('button', controls, 'Settings');
  settingsToggle.type = 'button';
  settingsToggle.className = 'settings';
  settingsToggle.setAttribute('aria-expanded', 'false');
  settingsToggle.setAttribute('aria-controls', 'libby-listener-options');
  const settings = element('div', player);
  settings.className = 'options';
  settings.id = 'libby-listener-options';
  settings.hidden = true;
  const voiceSelect = element('select', element('label', settings, 'Voice'));
  const preview = element('button', settings, 'Preview voice');
  preview.type = 'button';
  const clickLabel = element('label', settings);
  const clickToRead = element('input', clickLabel);
  clickToRead.type = 'checkbox';
  clickToRead.checked = true;
  element('span', clickLabel, 'Click words to play');
  const highlightName = 'libby-listener-current-word';
  const highlights = window.CSS?.highlights;
  const highlightLabel = element('label', settings);
  const highlightWords = element('input', highlightLabel);
  highlightWords.type = 'checkbox';
  highlightWords.checked = true;
  highlightLabel.hidden = !highlights;
  element('span', highlightLabel, 'Highlight words');
  settingsToggle.addEventListener('click', () => {
    const expanded = settings.hidden;
    settings.hidden = !expanded;
    settingsToggle.setAttribute('aria-expanded', String(expanded));
  });
  const status = element('p', player);
  status.className = 'status';
  status.setAttribute('role', 'status');
  const readyMessage = '';
  let article = null;
  let blocks = [];
  let voices = [];
  let selectedVoiceURI = '';
  let session = null;
  let utterance = null;
  let gapTimer = null;
  let chosenParagraph = null;
  let chosenOffset = 0;
  let draggingSeek = false;
  let wordPlayback = null;
  const measuredPaces = new Map();
  let timeline = null;
  let atEnd = false;
  let scrollTimer = null;

  function isPreferredVoice(voice) {
    return voice.lang.toLowerCase() === 'en-us'
      && /^google us english 5\s*\(natural\)(?:\s*\(en-us\))?$/i.test(voice.name.trim());
  }

  function loadVoices() {
    if (!panel.isConnected) return;
    const language = (article?.lang || document.documentElement.lang || 'en').split('-')[0];
    const rank = voice => 2 * Number(voice.lang.split('-')[0] === language)
      + Number(/premium|enhanced|natural/i.test(voice.name));
    voices = speech.getVoices().filter(voice => voice.localService);
    voices.sort((a, b) => Number(isPreferredVoice(b)) - Number(isPreferredVoice(a))
      || rank(b) - rank(a) || a.name.localeCompare(b.name));
    voiceSelect.replaceChildren(...voices.map(voice =>
      new Option(voice.name + ' (' + voice.lang + ')', voice.voiceURI)));
    if (voices.some(voice => voice.voiceURI === selectedVoiceURI)) {
      voiceSelect.value = selectedVoiceURI;
    }
    refreshButtons();
    if (!voices.length && !session) status.textContent = 'No local voices found. Add a voice in macOS Accessibility settings, then reload Libby.';
    else if (status.textContent.startsWith('No local voices')) status.textContent = readyMessage;
    prepareTimeline();
    refreshRemaining();
  }

  function refreshButtons() {
    const action = !session ? 'Play' : session.paused ? 'Resume' : 'Pause';
    play.setAttribute('aria-label', action);
    play.title = action;
    playIcon.className = 'icon ' + (action === 'Pause' ? 'pause' : 'play');
    play.disabled = !session && !voices.length;
    stop.disabled = !session && !utterance;
    preview.disabled = !voices.length;
  }

  function setPosition(index, previewing = false) {
    if (!blocks.length) {
      position.textContent = '';
      seek.removeAttribute('aria-valuetext');
      return;
    }
    const label = 'Paragraph ' + (index + 1) + ' of ' + blocks.length;
    if (!previewing) seek.value = String(index + 1);
    seek.setAttribute('aria-valuetext', label);
    position.textContent = label;
    refreshRemaining();
  }

  function visibleParagraph() {
    const viewportTop = Math.max(0, article.parentElement.getBoundingClientRect().top);
    const index = blocks.findIndex(block => block.getBoundingClientRect().bottom > viewportTop + 4);
    return index < 0 ? blocks.length - 1 : index;
  }

  function planBlock(block, language, offset = 0) {
    const text = narrationText(block.innerText);
    const segments = speechSegments(text.slice(offset), language, /^H[1-6]$/.test(block.tagName));
    for (const segment of segments) {
      segment.start += offset;
      segment.plan = spokenWords(segment.text, language);
    }
    return { text, segments };
  }

  function summarizeSegments(segments) {
    return segments.reduce((sum, segment) => ({
      beats: sum.beats + segment.plan.beats,
      gap: sum.gap + segment.gap,
      words: sum.words + segment.plan.words.length
    }), { beats: 0, gap: 0, words: 0 });
  }

  function currentVoice() {
    return session?.voice ?? voices.find(voice => voice.voiceURI === voiceSelect.value);
  }

  function prepareTimeline() {
    const language = currentVoice()?.lang || article?.lang || document.documentElement.lang || 'en-US';
    if (timeline?.language === language && timeline.blocks === blocks) return;
    const source = blocks;
    const totals = Array(source.length + 1);
    totals[source.length] = { beats: 0, gap: 0, words: 0 };
    const candidate = { language, blocks: source, totals };
    timeline = candidate;
    let index = source.length - 1;
    function batch() {
      if (timeline !== candidate) return;
      const start = index;
      const started = performance.now();
      for (; index >= 0; index -= 1) {
        const part = summarizeSegments(planBlock(source[index], language).segments);
        const following = totals[index + 1];
        totals[index] = {
          beats: following.beats + part.beats,
          gap: following.gap + part.gap,
          words: following.words + part.words
        };
        if (start - index >= 5 || performance.now() - started >= 8) {
          index -= 1;
          break;
        }
      }
      if (index >= 0) window.setTimeout(batch, 0);
      else refreshRemaining();
    }
    batch();
  }

  function audioTime(totals, pace, rate) {
    return totals.beats * pace + totals.gap / rate;
  }

  function elapsedSpeech(timing) {
    return timing?.startedAt == null ? 0
      : Math.max(0, (timing.pausedAt ?? performance.now()) - timing.startedAt - timing.pausedFor);
  }

  function remainingLabel(ms) {
    if (ms < 5000) return 'Under 5s left in this part';
    const seconds = Math.ceil(ms / 5000) * 5;
    if (seconds < 60) return 'About ' + seconds + 's left in this part';
    const minutes = Math.ceil(seconds / 60);
    if (minutes < 60) return 'About ' + minutes + 'm left in this part';
    const hours = Math.floor(minutes / 60);
    const extra = minutes % 60;
    return 'About ' + hours + 'h' + (extra ? ' ' + extra + 'm' : '') + ' left in this part';
  }

  function refreshRemaining() {
    if (!blocks.length || !timeline) {
      remaining.textContent = '';
      readingPace.textContent = '';
      return;
    }
    const voice = currentVoice();
    const rate = Number(speed.value);
    const pace = measuredPaces.get(voice?.voiceURI + '|' + rate) ?? 320 / rate;
    const total = timeline.totals[0];
    const totalMs = total ? audioTime(total, pace, rate) : 0;
    readingPace.textContent = totalMs ? '≈ ' + Math.round(total.words * 60000 / totalMs) + ' WPM' : '';

    if (atEnd && !draggingSeek) {
      remaining.textContent = 'End of this part';
      return;
    }
    const current = draggingSeek ? null : session;
    const index = current?.index ?? Number(seek.value) - 1;
    const later = timeline.totals[index];
    if (!later) {
      remaining.textContent = 'Estimating time…';
      return;
    }
    let ms = audioTime(later, pace, rate);
    if (!current && !draggingSeek && chosenOffset && blocks[index] && timeline.totals[index + 1]) {
      const tail = summarizeSegments(planBlock(blocks[index], timeline.language, chosenOffset).segments);
      ms = audioTime(timeline.totals[index + 1], pace, rate) + audioTime(tail, pace, rate);
    }
    if (current) {
      ms += audioTime(summarizeSegments(current.segments), pace, rate);
      if (current.inflight) {
        const estimate = current.inflight.plan.beats * (wordPlayback?.msPerBeat ?? pace);
        ms += Math.max(0, estimate - elapsedSpeech(wordPlayback)) + current.inflight.gap / rate;
      } else if (current.gapUntil) ms += Math.max(0, current.gapUntil - performance.now());
    }
    remaining.textContent = remainingLabel(ms);
  }

  function clearWordClock() {
    if (wordPlayback?.timer != null) window.clearTimeout(wordPlayback.timer);
    wordPlayback = null;
  }

  function cancelAudio() {
    clearWordClock();
    highlights?.delete(highlightName);
    if (gapTimer !== null) {
      window.clearTimeout(gapTimer);
      gapTimer = null;
    }
    if (utterance) {
      utterance = null;
      speech.cancel();
    }
  }

  function finish(message) {
    session = null;
    cancelAudio();
    refreshButtons();
    if (message !== undefined) status.textContent = message;
    refreshRemaining();
  }

  function say(text, voice, onEnd, segment, paragraphWords) {
    const rate = Number(speed.value);
    const plan = segment?.plan ?? spokenWords(text, voice.lang);
    const next = new SpeechSynthesisUtterance(plan.text);
    utterance = next;
    next.voice = voice;
    next.lang = voice.lang;
    next.rate = rate;
    if (segment && plan.words.length) {
      trackWords(next, voice, rate, plan, segment.start, paragraphWords);
    }
    next.onend = () => {
      if (utterance !== next) return;
      if (wordPlayback?.utterance === next) {
        rememberPace(wordPlayback);
        clearWordClock();
      }
      utterance = null;
      onEnd();
    };
    next.onerror = event => {
      if (utterance !== next) return;
      utterance = null;
      finish('Playback stopped (' + event.error + '). Try another voice.');
    };
    if (speech.paused) speech.resume();
    speech.speak(next);
    refreshButtons();
  }

  function narrationText(text) {
    return text.replace(/\u00ad/gu, '').trim().replace(/\s+/gu, ' ')
      .replace(/([“‘]) +/gu, '$1')
      .replace(/ +”/gu, '”')
      .replace(/([.!?,]) +’/gu, '$1’')
      .replace(/(?:\. *){2}\./gu, '…')
      .replace(/(?<=[\p{L}\p{N}”’]) +…/gu, '…');
  }

  const speechVerb = '(?:said|says|asked|asks|answered|replied|responded|added|continued|whispered|murmured|shouted|yelled|exclaimed|cried|muttered|retorted|called|snapped)';
  const speaker = /(?:(?:[Hh]e|[Ss]he|[Tt]hey|[Ww]e|I|[Yy]ou)|[A-Z]\p{L}+(?:[-’']\p{L}+)?(?: [A-Z]\p{L}+(?:[-’']\p{L}+)?){0,2})/u.source;
  const spokenTag = /(?:[Tt]he|[Aa]n?) [a-z]+(?: [a-z]+)?/u.source;
  const attribution = new RegExp('^(?:(?:' + speaker + '|' + spokenTag + ') (?:[a-z]+ly ){0,2}'
    + speechVerb + '|' + speechVerb + ' (?:' + speaker + '|' + spokenTag + '))\\b', 'u');
  const titleAtEnd = /\b(?:Mr|Mrs|Ms|Mx|Dr|Prof|Rev|Hon|Gen|Col|Lt|Capt|Sgt|Gov|Sen|Rep|Pres|Mt|Fig|Vol|Ch|pp)\.$/iu;
  const startOfNewThought = /^(?:I|He|She|It|They|We|You|The|This|That|These|Those|Then|There|Here|Next|But|And|However|Meanwhile|Afterward|Instead)\b/u;

  function isContinuation(previous, next) {
    if (/[?!…][”’"']$/u.test(previous) && (/^[a-z]/u.test(next) || attribution.test(next))) return true;
    if (titleAtEnd.test(previous) || /\b(?:e\.g|i\.e|vs|cf)\.$/iu.test(previous)) {
      return /^[\p{L}\p{N}]/u.test(next);
    }
    if (/\bNo\.$/u.test(previous) && /^\d/u.test(next)) return true;
    if (/\b[A-Z]\.$/u.test(previous) && /^[A-Z]\p{L}/u.test(next)) {
      return !startOfNewThought.test(next);
    }
    return false;
  }

  function utteranceChunks(sentence, english) {
    const preferredLength = 120;
    const softLimit = 165;
    const hardLimit = 245;
    const chunks = [];
    let remaining = sentence;
    while (remaining.length > softLimit) {
      const visible = remaining.slice(0, hardLimit + 1);
      const options = Array.from(visible.matchAll(/[,;:—–] +/gu), match => ({
        split: match.index + 1,
        gap: /[;:]/u.test(match[0]) ? 150 : /[—–]/u.test(match[0]) ? 120 : 95,
        penalty: /[;:—–]/u.test(match[0]) ? 0 : 12
      }));
      if (english) {
        options.push(...Array.from(visible.matchAll(/ +(?=(?:but|because|although|whereas|while|which|yet|so that|even though)\b)/giu),
          match => ({ split: match.index, gap: 75, penalty: 25 })));
      }
      const candidate = options.filter(item => item.split >= 65 && remaining.length - item.split >= 32)
        .sort((a, b) => Math.abs(a.split - preferredLength) + a.penalty
          - Math.abs(b.split - preferredLength) - b.penalty)[0];
      if (!candidate && remaining.length <= hardLimit) break;
      const split = candidate?.split ?? remaining.slice(0, hardLimit + 1).lastIndexOf(' ');
      if (split <= 0) break;
      chunks.push({ text: remaining.slice(0, split).trimEnd(), gap: candidate?.gap ?? 45 });
      remaining = remaining.slice(split).trimStart();
    }
    if (remaining) chunks.push({ text: remaining, gap: 0 });
    return chunks;
  }

  function speechSegments(text, language, isHeading) {
    const normalized = narrationText(text);
    const segmenter = new Intl.Segmenter(language, { granularity: 'sentence' });
    const sentences = [];
    const english = /^en(?:-|$)/i.test(language);
    for (const item of segmenter.segment(normalized)) {
      const next = item.segment.trim();
      if (!next) continue;
      const last = sentences.length - 1;
      if (english && last >= 0 && isContinuation(sentences[last], next)) sentences[last] += ' ' + next;
      else sentences.push(next);
    }

    const segments = [];
    let cursor = 0;
    for (const sentence of sentences) {
      const chunks = utteranceChunks(sentence, english);
      const endings = sentence.replace(/[”’"')\]]+$/u, '');
      const gap = endings.endsWith('…') ? 320 : /[?!]$/u.test(endings) ? 240 : 200;
      chunks.forEach((chunk, index) => {
        const start = normalized.indexOf(chunk.text, cursor);
        segments.push({ text: chunk.text, start, gap: index === chunks.length - 1 ? gap : chunk.gap });
        cursor = start + chunk.text.length;
      });
    }
    if (segments.length) {
      const finalSegment = segments[segments.length - 1];
      finalSegment.gap = Math.max(finalSegment.gap, isHeading ? 440 : 340);
    }
    return segments;
  }

  function lexicalWords(text, language) {
    const boundaries = new Intl.Segmenter(language, { granularity: 'word' }).segment(text);
    return Array.from(boundaries).filter(item => item.isWordLike);
  }

  function spokenWords(text, language) {
    const english = /^en(?:-|$)/i.test(language);
    const words = [];
    let spoken = '';
    let cursor = 0;
    let beats = 0;
    for (const { segment, index } of lexicalWords(text, language)) {
      const separator = text.slice(cursor, index);
      if (words.length && /[,;:—–…]/u.test(separator)) beats += 0.24;
      spoken += separator;
      words.push({ speechIndex: spoken.length, sourceIndex: index, beats });
      // The phonetic spelling avoids voices swallowing the A in this specific initialism.
      const pronunciation = english ? segment.replace(/^(Gen)?A\.?I([’']?s)?$/u,
        (_, gen, suffix) => (gen ? 'gen ' : '') + (suffix ? 'ay eyes' : 'ay eye')) : segment;
      spoken += pronunciation;
      beats += 0.62 + Math.min(1.1, pronunciation.length * 0.085);
      cursor = index + segment.length;
    }
    return { text: spoken + text.slice(cursor), words, beats };
  }

  function paragraphWordRanges(block, text, language) {
    const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode(node) {
        if (node.parentElement?.closest('[hidden],[aria-hidden="true"]')) return NodeFilter.FILTER_REJECT;
        return node.nodeType === Node.TEXT_NODE || node.tagName === 'BR'
          ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });
    const pieces = [];
    let raw = '';
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      if (node.tagName === 'BR') {
        raw += ' ';
        continue;
      }
      if (!node.length) continue;
      pieces.push({ node, start: raw.length });
      raw += node.data;
    }
    const ranges = new Map();
    if (!pieces.length) return ranges;

    const rawWords = lexicalWords(raw, language);
    let nextWord = 0;
    let piece = 0;
    const address = offset => {
      while (piece + 1 < pieces.length && pieces[piece + 1].start <= offset) piece += 1;
      return [pieces[piece].node, offset - pieces[piece].start];
    };
    const compare = value => value.replace(/\u00ad/gu, '').normalize('NFC');
    for (const word of lexicalWords(text, language)) {
      const match = rawWords.slice(nextWord, nextWord + 8).findIndex(item =>
        compare(item.segment) === compare(word.segment));
      if (match < 0) continue;
      nextWord += match;
      const rawWord = rawWords[nextWord++];
      ranges.set(word.index, {
        start: address(rawWord.index),
        end: address(rawWord.index + rawWord.segment.length)
      });
    }
    return ranges;
  }

  function showWord(timing, index) {
    if (index === timing.visible) return;
    timing.visible = index;
    if (!highlights || !highlightWords.checked) return;
    const word = timing.words[index];
    const address = word && timing.ranges.get(timing.offset + word.sourceIndex);
    if (!address) {
      highlights.delete(highlightName);
      return;
    }
    const range = document.createRange();
    range.setStart(...address.start);
    range.setEnd(...address.end);
    highlights.set(highlightName, new Highlight(range));
  }

  function wordClockTick(timing) {
    if (!highlights || !timing.ranges.size || wordPlayback !== timing || timing.pausedAt !== null || timing.hasWordEvents) return;
    const time = (performance.now() - timing.startedAt - timing.pausedFor) / timing.msPerBeat;
    const index = timing.words.findLastIndex(word => word.beats <= time);
    if (index >= 0) showWord(timing, index);
    if (index + 1 < timing.words.length) {
      timing.timer = window.setTimeout(() => wordClockTick(timing), 55);
    }
  }

  function rememberPace(timing) {
    if (timing.startedAt === null || timing.totalBeats < 4) return;
    const pace = elapsedSpeech(timing) / timing.totalBeats;
    if (pace >= 130 / timing.rate && pace <= 700 / timing.rate) {
      measuredPaces.set(timing.key, timing.msPerBeat * 0.72 + pace * 0.28);
    }
  }

  function trackWords(next, voice, rate, plan, offset, ranges) {
    const key = voice.voiceURI + '|' + rate;
    const timing = {
      utterance: next, words: plan.words, totalBeats: plan.beats, offset, ranges, key, rate,
      msPerBeat: measuredPaces.get(key) ?? 320 / rate,
      startedAt: null, pausedAt: null, pausedFor: 0, timer: null, visible: -1, hasWordEvents: false
    };
    wordPlayback = timing;
    next.onstart = () => {
      if (wordPlayback !== timing) return;
      timing.startedAt = performance.now();
      if (timing.pausedAt !== null) timing.pausedAt = timing.startedAt;
      wordClockTick(timing);
    };
    next.onboundary = event => {
      if (wordPlayback !== timing || timing.pausedAt !== null || event.name !== 'word') return;
      const index = timing.words.findLastIndex(word => word.speechIndex <= event.charIndex);
      if (index < 0) return;
      if (index > 0 && !timing.hasWordEvents) {
        timing.hasWordEvents = true;
        window.clearTimeout(timing.timer);
        timing.timer = null;
      }
      showWord(timing, index);
    };
  }

  function pauseWordClock() {
    if (!wordPlayback) return;
    wordPlayback.pausedAt = performance.now();
    window.clearTimeout(wordPlayback.timer);
    wordPlayback.timer = null;
  }

  function resumeWordClock() {
    const timing = wordPlayback;
    if (!timing || timing.pausedAt === null) return;
    if (timing.startedAt !== null) timing.pausedFor += performance.now() - timing.pausedAt;
    timing.pausedAt = null;
    if (timing.startedAt !== null) wordClockTick(timing);
  }

  highlightWords.addEventListener('change', () => {
    if (!highlightWords.checked) highlights?.delete(highlightName);
    else if (wordPlayback && wordPlayback.visible >= 0) {
      const index = wordPlayback.visible;
      wordPlayback.visible = -1;
      showWord(wordPlayback, index);
    }
  });

  function continuePlayback() {
    const current = session;
    if (!current || current.paused) return;
    current.gapUntil = 0;
    if (!current.segments.length) {
      const block = blocks[current.index];
      if (!block) {
        atEnd = true;
        finish('End of this part. Choose Next Part in Libby, then press Play.');
        return;
      }
      chosenParagraph = current.index;
      chosenOffset = current.offset;
      block.scrollIntoView({ block: 'nearest' });
      if (!draggingSeek) setPosition(current.index);
      const { text, segments } = planBlock(block, current.voice.lang, current.offset);
      current.words = highlights ? paragraphWordRanges(block, text, current.voice.lang) : new Map();
      current.segments = segments;
      current.offset = 0;
      current.index += 1;
      if (!current.segments.length) {
        continuePlayback();
        return;
      }
    }
    const segment = current.segments.shift();
    current.inflight = segment;
    say(segment.text, current.voice, () => {
      current.inflight = null;
      if (session !== current || current.paused) return;
      if (!segment.gap) {
        continuePlayback();
        return;
      }
      const gapMs = Math.round(segment.gap / Number(speed.value));
      current.gapUntil = performance.now() + gapMs;
      gapTimer = window.setTimeout(() => {
        gapTimer = null;
        if (session === current) continuePlayback();
      }, gapMs);
      refreshRemaining();
    }, segment, current.words);
    refreshRemaining();
  }

  function startParagraph(index, voice, paused = false, offset = 0) {
    cancelAudio();
    session = { index, offset, segments: [], voice, paused, inflight: null, gapUntil: 0 };
    atEnd = false;
    status.textContent = readyMessage;
    prepareTimeline();
    refreshButtons();
    refreshRemaining();
    if (!paused) continuePlayback();
  }

  play.addEventListener('click', () => {
    if (session) {
      session.paused = !session.paused;
      if (session.paused) {
        if (gapTimer !== null) window.clearTimeout(gapTimer);
        gapTimer = null;
        session.gapUntil = 0;
        if (utterance) {
          pauseWordClock();
          speech.pause();
        }
      } else if (utterance) {
        resumeWordClock();
        speech.resume();
      }
      else continuePlayback();
      refreshButtons();
      refreshRemaining();
      return;
    }
    const voice = voices.find(item => item.voiceURI === voiceSelect.value);
    if (!article || !voice || !blocks.length) return;
    startParagraph(chosenParagraph ?? visibleParagraph(), voice, false, chosenOffset);
  });

  voiceSelect.addEventListener('change', () => {
    selectedVoiceURI = voiceSelect.value;
    prepareTimeline();
    refreshRemaining();
  });
  speed.addEventListener('change', refreshRemaining);

  seek.addEventListener('input', () => {
    draggingSeek = true;
    setPosition(Number(seek.value) - 1, true);
  });

  seek.addEventListener('change', () => {
    draggingSeek = false;
    const index = Number(seek.value) - 1;
    if (!blocks[index]) return;
    chosenParagraph = index;
    chosenOffset = 0;
    atEnd = false;
    setPosition(index);
    blocks[index].scrollIntoView({ block: 'start' });
    if (session) startParagraph(index, session.voice, session.paused);
    if (!session || session.paused) status.textContent = readyMessage;
  });

  function caretAtPoint(x, y) {
    const position = document.caretPositionFromPoint?.(x, y);
    const fallback = position ? null : document.caretRangeFromPoint?.(x, y);
    const node = position?.offsetNode ?? fallback?.startContainer;
    const offset = position?.offset ?? fallback?.startOffset;
    if (node?.nodeType !== Node.TEXT_NODE) return null;

    // A caret can snap to text even when the click lands in blank space on the line.
    const hit = document.createRange();
    hit.setStart(node, Math.max(0, offset - 1));
    hit.setEnd(node, Math.min(node.length, offset + 1));
    const onText = Array.from(hit.getClientRects()).some(rect =>
      x >= rect.left - 1 && x <= rect.right + 1 && y >= rect.top && y <= rect.bottom);
    return onText ? { node, offset } : null;
  }

  function clickedWordOffset(block, caret, language) {
    if (!caret || !block.contains(caret.node)) return null;
    const range = document.createRange();
    range.selectNodeContents(block);
    range.setEnd(caret.node, caret.offset);
    const rawPrefix = range.toString();
    const prefix = narrationText(rawPrefix);
    const text = narrationText(block.innerText);
    if (!text.startsWith(prefix)) return null;
    const offset = prefix.length + Number(/\s$/u.test(rawPrefix) && text[prefix.length] === ' ');
    const words = new Intl.Segmenter(language, { granularity: 'word' }).segment(text);
    // At the trailing edge of a word, the browser may report the caret on its first space.
    const adjacent = words.containing(Math.min(offset, Math.max(0, text.length - 1)));
    const prior = offset > 0 && words.containing(offset - 1);
    const word = adjacent?.isWordLike ? adjacent : prior?.isWordLike ? prior
      : Array.from(words).find(item => item.isWordLike && item.index >= offset);
    if (!word) return null;
    return /[“‘"([{]/u.test(text[word.index - 1] || '') ? word.index - 1 : word.index;
  }

  function playFromClick(event) {
    if (!article || !clickToRead.checked || event.detail !== 1 || event.button !== 0
      || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey
      || event.defaultPrevented || document.getSelection()?.isCollapsed === false) return;
    const target = event.target;
    if (!article.contains(target) || target.closest('a,button,input,select,textarea,[role=button]')) return;
    const block = target.closest(blockSelector);
    const index = blocks.indexOf(block);
    const voice = voices.find(item => item.voiceURI === voiceSelect.value);
    if (index < 0 || !voice) return;
    const offset = clickedWordOffset(block, caretAtPoint(event.clientX, event.clientY), voice.lang);
    if (offset === null) return;
    startParagraph(index, voice, false, offset);
  }

  document.addEventListener('click', playFromClick);
  stop.addEventListener('click', () => finish(readyMessage));
  preview.addEventListener('click', () => {
    const voice = voices.find(item => item.voiceURI === voiceSelect.value);
    if (!voice) return;
    finish('Playing a short voice sample.');
    say('Here is how this voice sounds when reading a book aloud.', voice, () => {
      refreshButtons();
      status.textContent = readyMessage;
    });
  });

  function syncVisiblePosition() {
    if (session || chosenParagraph !== null || draggingSeek || scrollTimer !== null) return;
    scrollTimer = window.setTimeout(() => {
      scrollTimer = null;
      if (article && !session && chosenParagraph === null && !draggingSeek) setPosition(visibleParagraph());
    }, 100);
  }

  function syncArticle() {
    const nextArticle = document.querySelector(articleSelector);
    if (nextArticle === article && (!article || panel.isConnected)) return;
    if (article && article !== nextArticle) {
      article.parentElement?.removeEventListener('scroll', syncVisiblePosition);
      if (scrollTimer !== null) window.clearTimeout(scrollTimer);
      scrollTimer = null;
    }
    const changed = article !== nextArticle;
    finish(readyMessage);
    article = nextArticle;
    atEnd = false;
    timeline = null;
    blocks = article ? Array.from(article.querySelectorAll(blockSelector)).filter(block =>
      block.getClientRects().length && block.innerText.trim() && !block.querySelector(blockSelector)) : [];
    chosenParagraph = null;
    chosenOffset = 0;
    draggingSeek = false;
    seek.max = String(Math.max(1, blocks.length));
    seek.disabled = blocks.length < 2;
    if (!article) {
      refreshRemaining();
      panel.remove();
      return;
    }
    const scroller = article.parentElement;
    scroller.before(panel);
    if (changed) scroller.addEventListener('scroll', syncVisiblePosition, { passive: true });
    setPosition(visibleParagraph());
    loadVoices();
  }

  speech.addEventListener('voiceschanged', loadVoices);
  new MutationObserver(syncArticle).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class']
  });
  window.setInterval(() => {
    if (!panel.isConnected) syncArticle();
  }, 1500);
  window.setInterval(() => {
    if (session && !session.paused) refreshRemaining();
  }, 1000);
  window.addEventListener('pagehide', () => finish());
  syncArticle();
})();
