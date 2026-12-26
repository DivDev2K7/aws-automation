// Builds a quiz from a question bank. No screen or database code, so it can be tested alone (tests/generator.test.mjs).
//
// A question: { id, topic, difficulty, text, options, answer, marks }, where `answer` is the index of the right option.
// Rules: { topics: ['Compute'], counts: { easy: 5, medium: 5, hard: 3 } }
export const DIFFICULTIES = ['easy', 'medium', 'hard']

export const sameText = (q) => q.text.trim().toLowerCase().replace(/\s+/g, ' ')

function shuffle(list, random) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// Questions that may be used: the chosen topics, with repeated wording counted once.
function usable(bank, topics) {
  const seen = new Set()
  return bank.filter((q) => {
    if (!topics.includes(q.topic) || seen.has(sameText(q))) return false
    seen.add(sameText(q))
    return true
  })
}

export function countAvailable(bank, topics) {
  const pool = usable(bank, topics)
  return Object.fromEntries(DIFFICULTIES.map((d) => [d, pool.filter((q) => q.difficulty === d).length]))
}

// How many questions are missing at each difficulty. Empty when the bank is big enough.
export function findShortages(bank, { topics, counts }) {
  const available = countAvailable(bank, topics)
  return DIFFICULTIES.filter((d) => counts[d] > available[d]).map((d) => ({
    difficulty: d,
    missing: counts[d] - available[d],
  }))
}

// Picks at random, easy to hard, sharing the questions out between the topics as evenly as the bank allows.
export function generateQuiz(bank, rules, random = Math.random) {
  if (findShortages(bank, rules).length) throw new Error('Not enough questions in the bank')
  const pool = shuffle(usable(bank, rules.topics), random)
  const used = Object.fromEntries(rules.topics.map((t) => [t, 0]))
  const quiz = []
  for (const difficulty of DIFFICULTIES) {
    const left = pool.filter((q) => q.difficulty === difficulty)
    for (let n = 0; n < rules.counts[difficulty]; n++) {
      const fewest = Math.min(...left.map((q) => used[q.topic]))
      const [picked] = left.splice(left.findIndex((q) => used[q.topic] === fewest), 1)
      used[picked.topic]++
      quiz.push(picked)
    }
  }
  return quiz
}

// Another question of the same difficulty that is not in the quiz, or null when there is none.
// `rejected` holds ids already swapped out; they only come back once everything else has been offered.
export function findReplacement(bank, topics, quiz, index, rejected = [], random = Math.random) {
  const inQuiz = new Set(quiz.map(sameText))
  const spare = usable(bank, topics).filter((q) => q.difficulty === quiz[index].difficulty && !inQuiz.has(sameText(q)))
  const fresh = spare.filter((q) => !rejected.includes(q.id))
  return shuffle(fresh.length ? fresh : spare, random)[0] ?? null
}

export const totalMarks = (quiz) => quiz.reduce((sum, q) => sum + q.marks, 0)
