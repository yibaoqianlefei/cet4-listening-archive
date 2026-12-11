// Accept complete expressions in context, preserving word order, tense and negation.
(() => {
  const alternatives = new Map(`
actions-1|We value product quality.|We place importance on product quality.|We care about the quality of our products.
actions-2|Many schools place great emphasis on reading.|Many schools value reading highly.
actions-3|These measures can make the air cleaner.
actions-4|We need to keep improving public services.
actions-5|These buses help cut air pollution.
actions-6|Local businesses develop new products.
actions-7|Many regions make great efforts to develop clean energy.
actions-8|These measures encourage international cooperation.
actions-9|The city is planning to introduce new policies.
actions-10|We have to take effective measures.
actions-11|The experts will draw up a plan.
actions-12|The city will carry out this policy next year.
actions-13|Students take part in research projects.
actions-14|Many teachers encourage people to read widely.
actions-15|Small businesses play an important part in the local economy.
actions-16|Transport costs greatly affect trade.
actions-17|These ports occupy an important strategic position in global trade.
actions-18|These projects contribute significantly to environmental protection.
actions-19|Students can deepen their understanding of Chinese history.
actions-20|Other cities can gain valuable experience from pilot projects.
actions-21|These rules offer strong safeguards for fair competition.
actions-22|Local banks strongly support small businesses.
policy-23|In recent years, China's government has introduced new policies.
policy-24|The city has adopted a series of measures to cut pollution.
policy-25|The government introduced a set of policies to help farmers.
policy-26|Services in both cities and the countryside have improved.
policy-27|Innovation has sped up the country's modernization.
policy-28|The project encourages international cooperation.
policy-29|Local companies need clear guidance on policy.
policy-30|The country is working to improve its social security system.
policy-31|They talked about the Chinese Dream in class.
economy-32|The factory's yearly output has doubled.
economy-33|The volume of the country's imports rose last year.
economy-34|The volume of the port's exports increased last year.
economy-35|Total trade volume rose rapidly.
economy-36|This project needs substantial financial investment.
economy-37|The company invested more in research and development.
economy-38|Better tools have boosted agricultural output.
economy-39|The new methods improve crop yields and quality.
economy-40|Innovation makes products more competitive.
economy-41|These policies support the development of the domestic economy.
economy-42|Trade has helped China's economy grow rapidly.
economy-43|Innovation promotes the high-quality development of the Chinese economy.
economy-44|She works at a private company.
economy-45|He started working for a state-owned company last year.
structure-46|The city has improved its public transportation in recent years.
structure-47|Hangzhou, the capital of Zhejiang, is well known for West Lake.
structure-48|The city issued policies and improved public services.
structure-49|A lovely girl opened the door.
structure-50|This book's author lives in Beijing.
structure-51|The university needs funds for scientific research.
structure-52|We are seeking people with relevant experience.
structure-53|We study traditional festivals which play an important role in local life.
structure-54|The exhibition introduces traditional festivals playing an important role in local life.
structure-55|The policies introduced last year support private businesses.
structure-56|The government announced a plan to help private businesses.
structure-57|With economic development, people's lives have improved.
structure-58|Public transportation is getting better in many cities.
structure-59|To reduce pollution, the city promotes clean energy.
structure-60|By improving public transportation, the city eased traffic pressure.
structure-61|Some cities, including Hangzhou, promote bike sharing.
structure-62|The policy also supports private businesses.
structure-63|According to the report, the volume of exports has risen.
structure-64|The event was delayed because of heavy rain.
structure-65|As a teacher, she places great emphasis on reading.
long-66|In recent years, the Chinese government has placed great emphasis on developing the private economy and has introduced a series of policies to support private businesses.
long-67|China has also taken an active part in international cooperation and made important contributions to global environmental protection.
long-68|To keep improving people's living environment, China has taken a series of effective measures, including vigorously developing clean energy, improving public transportation, promoting bike sharing and introducing waste sorting.
time-69|I have already submitted my scholarship application.
time-70|The government is taking steps to cut air pollution.
time-71|Online education will play a greater role in the future.
time-72|Nowadays more young people choose to set up their own businesses.
time-73|In recent years, the popularity of shared bikes has eased traffic pressure.
time-74|Scientists have been studying the effects of climate change for a long time.
time-75|For thousands of years, traditional Chinese medicine has been used to treat illnesses.
time-76|The number of people shopping online has grown rapidly since the Internet became widely available.
time-77|Since ancient times, Chinese people have valued education highly.
time-78|Higher education in China has expanded considerably since reform and opening up.
time-79|By the end of last year, many companies had adopted remote work.
time-80|In the past, people mainly depended on newspapers for news.
time-81|Thousands of years ago, people farmed with simple tools.
time-82|In ancient times, goods were mainly transported by horse.
time-83|In ancient China, only a few people had access to education.
time-84|AI will change how we work in the near future.
time-85|The Chinese government has been making great efforts to implement compulsory education.
time-86|In recent years, northeastern China has been vigorously developing its ice and snow resources.
time-87|People invented a lot of simple tools in the past.
time-88|Nowadays, many people have already recognized the importance of health.
actions-89|Teachers value practical skills.
actions-90|Parents pay close attention to school safety.
actions-91|Better training can improve competitiveness.
actions-92|These tools help advance scientific research.
actions-93|They continually improve their services.
actions-94|These teams steadily improve product quality.
actions-95|Costs tend to fall as production increases.
actions-96|The teams will implement the plan together.
actions-97|Local residents take part in protecting the environment.
policy-98|The city introduced a series of initiatives to help small businesses.
policy-99|The policy benefits both urban and rural areas.
time-100|Many students are currently studying online.
time-101|The library is currently closed.
structure-102|Schools in this city offer lunch to students.
structure-103|This question has a simple answer.
structure-104|Students from rural areas participated in the project.
structure-105|As the economy expands, local companies are creating more jobs.
structure-106|The city reserved funds for environmental protection.
structure-107|Through international cooperation, countries share their research results.
structure-108|Cities like Hangzhou encourage bike sharing.
structure-109|The plan is based on the results of local research.
structure-110|Because it rained heavily, the event was delayed.
`.trim().split("\n").map(row => {
    const [id, ...sentences] = row.split("|");
    return [id, sentences];
  }));
  const equivalents = [
    ["product quality","the quality of products","the quality of our products"],
    ["attach great importance to","attach great significance to"],
    ["public transportation","public transport"], ["transportation costs","transport costs"],
    ["shared bikes","shared bicycles"], ["bicycle sharing","bike sharing"],
    ["private companies","private enterprises","private businesses"], ["private company","private enterprise"],
    ["state owned company","state owned enterprise"], ["small companies","small businesses"],
    ["annual output","annual production","yearly output"], ["research and development","r and d"],
    ["take part in","participate in","engage in"], ["took part in","participated in"],
    ["carry out","implement"], ["carried out","implemented"],
    ["attach great importance to","pay great attention to","place great emphasis on"],
    ["attaches great importance to","pays great attention to","places great emphasis on"],
    ["attached great importance to","paid great attention to","placed great emphasis on"],
    ["attach importance to","pay attention to"], ["has risen","has increased"],
    ["play a significant role in","play an important role in","play an important part in"],
    ["international cooperation","international collaboration"],
    ["at present","currently"], ["modernisation","modernization"],
    ["recognised","recognized"], ["artificial intelligence","ai"]
  ];
  function normalize(text) {
    return text.normalize("NFKC").toLowerCase().replace(/[’‘]/g,"'")
      .replace(/\b(i|we|you|they)'ve\b/g,"$1 have").replace(/\b(i|you|he|she|we|they|it)'ll\b/g,"$1 will")
      .replace(/\b(we|they|you)'re\b/g,"$1 are").replace(/\bi'm\b/g,"i am")
      .replace(/&/g," and ").replace(/[-‐‑–—]/g," ").replace(/[.,!?:;"“”()，。！？；：]/g," ")
      .replace(/\s+/g," ").trim();
  }
  function canonical(text) {
    let padded = " " + normalize(text) + " ";
    for (const [first, ...rest] of equivalents) {
      for (const variant of rest) padded = padded.replaceAll(" " + variant + " ", " " + first + " ");
    }
    return padded.trim();
  }
  const modifiers = ["in recent years","in the past","in ancient times","in ancient china","by the end of last year","since ancient times","for thousands of years","thousands of years ago","in the near future","in the future","last year","next year","at present","nowadays","in many cities","for a long time"];
  function timeOrder(text) {
    for (const modifier of modifiers) {
      if (text.endsWith(" " + modifier)) return modifier + " " + text.slice(0,-modifier.length-1);
    }
    return text;
  }
  function candidatesFor(card, mode) {
    return mode === "translation" ? [card.sentenceEn, ...alternatives.get(card.id)] : [card.en, ...card.aliases];
  }
  function grade(card, mode, draft) {
    const clean = mode === "translation" ? text => timeOrder(canonical(text)) : normalize;
    const answer = clean(draft);
    return {known:candidatesFor(card, mode).some(text => clean(text) === answer)};
  }

  // Keep offsets in the original answer so punctuation, line breaks and the learner's spelling survive rendering.
  function tokens(text) {
    const result = [];
    for (const match of text.matchAll(/[^\s.,!?:;"“”()，。！？；：\-‐‑–—&]+|&/gu)) {
      if (result.length >= 300) {
        result.push({key:"", start:match.index, end:text.length});
        break;
      }
      for (const key of normalize(match[0]).split(" ").filter(Boolean)) {
        result.push({key, start:match.index, end:match.index + match[0].length});
      }
    }
    return result;
  }
  const families = equivalents.map(variants => variants.map(v => normalize(v).split(" ")));
  function matchingPhrases(words) {
    return words.map((_, at) => {
      const matches = [];
      families.forEach((variants, family) => {
        for (const phrase of variants) {
          if (phrase.every((word, k) => words[at + k]?.key === word)) matches.push({family, size:phrase.length});
        }
      });
      return matches;
    });
  }
  function align(answer, reference, phrases) {
    const ref = tokens(reference);
    const refPhrases = phrases ? matchingPhrases(ref) : null;
    const cols = ref.length + 1;
    const end = (answer.length + 1) * cols - 1;
    const costs = new Float64Array(end + 1).fill(Infinity);
    const prior = new Int32Array(end + 1);
    const matched = new Uint8Array(end + 1);
    costs[0] = 0;
    for (let i = 0; i <= answer.length; i++) {
      for (let j = 0; j <= ref.length; j++) {
        const here = i * cols + j;
        const step = (take, give, penalty) => {
          const next = here + take * cols + give;
          const cost = costs[here] + penalty;
          if (cost < costs[next]) {
            costs[next] = cost; prior[next] = here; matched[next] = penalty === 0;
          }
        };
        if (i < answer.length && j < ref.length) {
          step(1, 1, answer[i].key === ref[j].key ? 0 : 1);
          if (phrases) {
            for (const a of phrases[i]) for (const b of refPhrases[j]) {
              if (a.family === b.family) step(a.size, b.size, 0);
            }
          }
        }
        if (i < answer.length) step(1, 0, 1);
        if (j < ref.length) step(0, 1, 1);
      }
    }
    const edits = [];
    for (let pos = end; pos > 0; pos = prior[pos]) {
      if (matched[pos]) continue;
      const i = Math.floor(prior[pos] / cols), j = prior[pos] % cols;
      const used = Math.floor(pos / cols) > i, needed = pos % cols > j;
      const start = answer[i]?.start ?? answer.at(-1)?.end ?? 0;
      edits.push({start, end:used ? answer[i].end : start,
        expected:needed ? reference.slice(ref[j].start,ref[j].end) : ""});
    }
    return {cost:costs[end], edits:edits.reverse()};
  }
  function comparableReferences(text, translation) {
    const results = [text];
    if (!translation) return results;
    const line = text.replace(/[.!?]+$/g,""), lower = line.toLowerCase();
    for (const modifier of modifiers) {
      if (lower.startsWith(modifier + ",") || lower.startsWith(modifier + " ")) {
        results.push(line.slice(modifier.length).replace(/^[,\s]+/,"") + " " + modifier);
      } else if (lower.endsWith(" " + modifier)) {
        results.push(modifier + ", " + line.slice(0,-modifier.length-1));
      }
    }
    return results;
  }
  function locateErrors(card, mode, draft) {
    const answer = tokens(draft), translation = mode === "translation";
    const phrases = translation ? matchingPhrases(answer) : null;
    let best;
    for (const candidate of candidatesFor(card, mode)) {
      for (const ref of comparableReferences(candidate,translation)) {
        const result = align(answer, ref, phrases);
        if (!best || result.cost < best.cost) best = result;
      }
    }
    // Several expanded words can share the same offset (e.g. "I've"). Mark that source span once.
    const edits = [];
    for (const edit of best.edits) {
      const last = edits.at(-1);
      if (last && (last.end > edit.start || (last.end === edit.start && last.start === last.end && edit.end === edit.start))) {
        last.end = Math.max(last.end, edit.end);
        last.expected = [last.expected, edit.expected].filter(Boolean).join(" ");
      } else edits.push(edit);
    }
    return edits;
  }
  window.translationGrader = {grade, locateErrors};
})();
