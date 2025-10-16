import React, { useState, useMemo } from 'react'

export default function App() {
  const [input, setInput] = useState(``)
  const [improved, setImproved] = useState('')
  const [selected, setSelected] = useState({})
  const [minRepeat, setMinRepeat] = useState(2)
  const [loadingSynonymsFor, setLoadingSynonymsFor] = useState(null)

  const synonymsMap = useMemo(() => ({
    very: ['extremely','remarkably','exceptionally'],
    good: ['excellent','solid','strong'],
    bad: ['poor','unsatisfactory','subpar'],
    nice: ['pleasant','agreeable','appealing'],
    big: ['large','substantial','considerable'],
    small: ['tiny','compact','modest'],
    thing: ['item','aspect','element'],
    things: ['items','aspects','elements'],
    people: ['individuals','folks','persons'],
    important: ['crucial','essential','vital'],
    interesting: ['intriguing','compelling','fascinating'],
    really: ['truly','genuinely','undeniably'],
    also: ['additionally','furthermore','besides'],
    uses: ['utilizes','employs','leverages'],
    use: ['utilize','employ','leverage'],
    show: ['display','demonstrate','reveal'],
    shows: ['demonstrates','reveals','displays'],
  }), [])

  function tokenize(text) {
    return text.match(/[\p{L}\p{N}'-]+/gu) || []
  }

  function wordFrequencies(text) {
    const tokens = tokenize(text.toLowerCase())
    const freq = {}
    tokens.forEach(t => freq[t] = (freq[t] || 0) + 1)
    return freq
  }

  function repeatedWords(text, threshold = 2) {
    const freq = wordFrequencies(text)
    const stopwords = new Set(['the','a','an','and','or','but','so','to','of','in','on','for','with','is','are','was','were','it','that','this','as','at','by','from','i','you','he','she','they','we','me','my','your','their'])
    const repeated = Object.entries(freq)
      .filter(([w,c]) => c >= threshold && !stopwords.has(w))
      .sort((a,b) => b[1]-a[1])
      .map(([word,count]) => ({ word, count, suggestions: synonymsMap[word] || [] }))
    return repeated
  }

  function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')
  }

  function highlightRepetitive(text, repeatedList) {
    if (!text) return ''
    const words = repeatedList.map(r => r.word).filter(Boolean)
    if (words.length === 0) return text
    const pattern = `\\b(${words.map(escapeRegex).join('|')})\\b`
    const regex = new RegExp(pattern, 'giu')
    return text.replace(regex, m => `<mark class='bg-yellow-200 rounded px-0.5'>${m}</mark>`)
  }

  function capitalize(s) {
    if (!s) return s
    return s[0].toUpperCase() + s.slice(1)
  }

  function replaceNthOccurrence(str, word, replacement, n) {
    const regex = new RegExp(`\\b${escapeRegex(word)}\\b`, 'giu')
    let i = 0
    return str.replace(regex, m => {
      i++
      if (i === n) {
        if (m[0] === m[0].toUpperCase()) return capitalize(replacement)
        return replacement
      }
      return m
    })
  }

  function generateImprovedParagraph(text, repeated) {
    if (!text) return ''
    let out = text
    repeated.forEach(r => {
      const { word, count } = r
      if (count < 2) return
      const userChoice = selected[word]
      const choiceList = Array.isArray(userChoice) && userChoice.length > 0 ? userChoice : r.suggestions
      if (!choiceList || choiceList.length === 0) return
      const toReplace = Math.max(1, Math.min(count - 1, choiceList.length))
      for (let i = 1; i <= toReplace; i++) {
        const repl = choiceList[(i-1) % choiceList.length]
        out = replaceNthOccurrence(out, word, repl, i)
      }
    })
    return out
  }

  async function fetchSynonymsDatamuse(word) {
    try {
      setLoadingSynonymsFor(word)
      const res = await fetch(`https://api.datamuse.com/words?rel_syn=${encodeURIComponent(word)}&max=8`)
      const arr = await res.json()
      const suggestions = Array.isArray(arr) ? arr.map(o => o.word).filter(Boolean) : []
      setSelected(prev => ({ ...prev, [word]: suggestions }))
      setLoadingSynonymsFor(null)
    } catch (e) {
      console.error('synonym fetch failed', e)
      setLoadingSynonymsFor(null)
    }
  }

  function onAnalyze() {
    const repeated = repeatedWords(input, minRepeat)
    const initialSelected = {}
    repeated.forEach(r => {
      initialSelected[r.word] = r.suggestions.slice(0,3)
    })
    setSelected(initialSelected)
    const improvedText = generateImprovedParagraph(input, repeated)
    setImproved(improvedText)
  }

  function onUpdateSuggestion(word, index, value) {
    setSelected(prev => {
      const copy = { ...prev }
      const arr = Array.isArray(copy[word]) ? [...copy[word]] : []
      arr[index] = value
      copy[word] = arr.filter(Boolean)
      return copy
    })
  }

  function onApplyEdits() {
    const repeated = repeatedWords(input, minRepeat)
    const improvedText = generateImprovedParagraph(input, repeated)
    setImproved(improvedText)
  }

  const repeated = repeatedWords(input, minRepeat)

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-gray-50 p-6 font-sans text-gray-900">
      <div className="max-w-4xl mx-auto shadow-lg rounded-2xl overflow-hidden border border-gray-200 bg-white">
        <header className="p-6 border-b">
          <h1 className="text-2xl font-bold">Unique Paragraph Rewriter</h1>
          <p className="text-sm text-gray-600 mt-1">Paste a paragraph, detect repeated words and replace them with varied synonyms to make it sound fresher.</p>
        </header>

        <main className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <section>
            <label className="block text-sm font-medium text-gray-700">Your paragraph</label>
            <textarea value={input} onChange={e => setInput(e.target.value)} rows={10}
              className="mt-2 w-full p-3 border rounded-lg resize-vertical focus:outline-none focus:ring"
              placeholder="Type or paste a paragraph here..." />

            <div className="flex items-center gap-3 mt-3">
              <label className="text-sm text-gray-600">Min repeat to detect:</label>
              <input type="number" min={2} value={minRepeat} onChange={e => setMinRepeat(Number(e.target.value))}
                className="w-16 p-1 border rounded" />
              <button onClick={onAnalyze} className="ml-auto bg-blue-600 text-white px-4 py-2 rounded shadow">Analyze</button>
              <button onClick={() => { setInput(''); setImproved(''); setSelected({}) }} className="ml-2 bg-gray-100 px-3 py-2 rounded">Clear</button>
            </div>

            <div className="mt-4 text-sm text-gray-700">
              <div className="font-medium">Original with highlights</div>
              <div className="mt-2 p-3 border rounded bg-gray-50" dangerouslySetInnerHTML={{ __html: highlightRepetitive(input, repeated) }} />
            </div>
          </section>

          <aside>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-medium">Detected repeated words</h2>
              <div className="text-sm text-gray-500">{repeated.length} found</div>
            </div>

            {repeated.length === 0 && (
              <div className="p-4 text-sm text-gray-500 border rounded">No repetitive words detected at the chosen threshold. Try lowering the threshold or paste a longer paragraph.</div>
            )}

            <div className="space-y-4">
              {repeated.map(r => (
                <div key={r.word} className="p-3 border rounded">
                  <div className="flex items-start gap-3">
                    <div className="text-lg font-semibold">{r.word}</div>
                    <div className="text-sm text-gray-500">used {r.count} times</div>
                  </div>

                  <div className="mt-2 text-sm text-gray-600">Suggestions (editable) — click to change or add your own:</div>
                  <div className="mt-2 grid grid-cols-1 gap-2">
                    {(selected[r.word] && selected[r.word].length > 0 ? selected[r.word] : r.suggestions).map((sugg,i) => (
                      <input key={i} value={sugg || ''} onChange={e => onUpdateSuggestion(r.word, i, e.target.value)}
                        className="w-full p-2 border rounded" />
                    ))}
                    <div className="flex gap-2 mt-2">
                      <button onClick={() => setSelected(prev => ({ ...prev, [r.word]: [...(prev[r.word] || r.suggestions || []), ''] }))}
                        className="px-3 py-1 text-sm border rounded">+ add suggestion</button>

                      <button onClick={() => { setSelected(prev => { const copy = { ...prev }; delete copy[r.word]; return copy }) }}
                        className="px-3 py-1 text-sm border rounded">reset</button>

                      <button onClick={async () => {
                        // fetch synonyms from Datamuse
                        await fetchSynonymsDatamuse(r.word)
                      }} className="ml-auto px-3 py-1 bg-indigo-600 text-white rounded text-sm">
                        {loadingSynonymsFor === r.word ? 'loading...' : 'fetch more'}
                      </button>

                      <button onClick={() => { const newImproved = generateImprovedParagraph(input, repeated.filter(x => x.word === r.word)); setImproved(newImproved) }}
                        className="px-3 py-1 bg-green-600 text-white rounded text-sm">quick replace</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4">
              <div className="text-sm font-medium">Improved paragraph</div>
              <textarea value={improved} onChange={e => setImproved(e.target.value)} rows={8} className="mt-2 w-full p-3 border rounded" />

              <div className="flex gap-2 mt-3">
                <button onClick={onApplyEdits} className="px-4 py-2 bg-blue-600 text-white rounded">Apply current suggestions</button>
                <button onClick={() => { navigator.clipboard && navigator.clipboard.writeText(improved) }} className="px-4 py-2 border rounded">Copy improved</button>
                <button onClick={() => { setInput(improved); setImproved(''); setSelected({}) }} className="px-4 py-2 border rounded">Use improved as original</button>
              </div>
            </div>
          </aside>
        </main>

        <footer className="p-4 text-sm text-gray-600 border-t">
          Tip: The app focuses on frequently repeated content words (nouns, verbs, adjectives). It avoids changing short function words ("the", "and", etc.). Edit suggestions when you want a different tone.
        </footer>
      </div>
    </div>
  )
}
