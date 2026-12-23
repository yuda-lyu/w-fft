//'dft'核心之對抗案例: 長度、形狀與輸入型態, 供測試與對拍共用(固定種子, 可重現)


//一維長度: 1、2、3、4為ml-fft下限與自行處理之邊界; 2冪次; 質數(31,97,101,127,997,4099); 合數與奇數
const lens1d = [1, 2, 3, 4, 5, 7, 8, 9, 12, 15, 16, 17, 31, 32, 33, 97, 100, 101, 127, 128, 129, 360, 997, 1000, 1024, 4099]


//二維形狀
const shapes2d = [[1, 1], [1, 5], [5, 1], [2, 3], [3, 2], [7, 11], [16, 16], [17, 32], [101, 64]]


//mkRnd, 固定種子之均勻亂數[-0.5,0.5)(MINSTD)
function mkRnd(seed) {
    let s = seed % 2147483647
    if (s <= 0) {
        s += 2147483646
    }
    return () => {
        s = (s * 48271) % 2147483647
        return s / 2147483647 - 0.5
    }
}


//positions, 脈衝位置: 長度不大者取全部, 大者取端點、四分位與固定種子之隨機位置
function positions(n, full = 40) {
    if (n <= full) {
        return Array.from({ length: n }, (_, i) => i)
    }
    let rnd = mkRnd(n + 7)
    let ps = [0, 1, 2, Math.floor(n / 4), Math.floor(n / 2), n - 2, n - 1]
    for (let i = 0; i < 5; i++) {
        ps.push(Math.floor((rnd() + 0.5) * n))
    }
    return [...new Set(ps)]
}


//cases1d, 長度n之各輸入型態, 回傳[{name,x},...]; x之元素為number或數字字串
function cases1d(n) {
    let rnd = mkRnd(1000 + n)
    let cs = []

    //常數
    cs.push({ name: 'const', x: Array.from({ length: n }, () => 2.5) })

    //單一脈衝(各位置)
    for (let p of positions(n)) {
        let x = new Array(n).fill(0)
        x[p] = 3
        cs.push({ name: `impulse@${p}`, x })
    }

    //單一頻率(整數bin與非整數頻率)
    for (let f of [Math.floor(n / 3), n / 7 + 0.3]) {
        cs.push({ name: `freq${f.toFixed(2)}`, x: Array.from({ length: n }, (_, j) => Math.cos(2 * Math.PI * f * j / n)) })
    }

    //交替正負
    cs.push({ name: 'alt', x: Array.from({ length: n }, (_, j) => (j % 2 === 0 ? 1 : -1)) })

    //極大與極小之混合
    cs.push({ name: 'mix', x: Array.from({ length: n }, (_, j) => (j % 3 === 0 ? 1e150 : 1e-150) * (rnd() < 0 ? -1 : 1) * (1 + rnd())) })

    //含數字字串(小數、指數、前後空白)
    let mkStr = (j) => {
        let v = rnd() * 100
        if (j % 4 === 0) {
            return String(v)
        }
        if (j % 4 === 1) {
            return ` ${v} `
        }
        if (j % 4 === 2) {
            return v.toExponential(8)
        }
        return v
    }
    cs.push({ name: 'strings', x: Array.from({ length: n }, (_, j) => mkStr(j)) })

    //亂數
    for (let seed of [11, 12, 13]) {
        let r = mkRnd(seed * 7919 + n)
        cs.push({ name: `rnd${seed}`, x: Array.from({ length: n }, () => r()) })
    }

    return cs
}


//cases2d, 形狀m×n之各輸入型態, 回傳[{name,x},...], x為m×n矩陣
function cases2d(m, n) {
    let rnd = mkRnd(2000 + m * 131 + n)
    let mk = (f) => Array.from({ length: m }, (_, i) => Array.from({ length: n }, (_, j) => f(i, j)))
    let cs = []

    cs.push({ name: 'const', x: mk(() => 2.5) })

    let ps = positions(m * n, 24)
    for (let p of ps) {
        let pi = Math.floor(p / n)
        let pj = p % n
        cs.push({ name: `impulse@${pi},${pj}`, x: mk((i, j) => (i === pi && j === pj ? 3 : 0)) })
    }

    cs.push({ name: 'freq', x: mk((i, j) => Math.cos(2 * Math.PI * (Math.floor(m / 3) * i / m + Math.floor(n / 3) * j / n))) })
    cs.push({ name: 'alt', x: mk((i, j) => ((i + j) % 2 === 0 ? 1 : -1)) })
    cs.push({ name: 'mix', x: mk((i, j) => ((i * n + j) % 3 === 0 ? 1e150 : 1e-150) * (rnd() < 0 ? -1 : 1) * (1 + rnd())) })
    cs.push({ name: 'strings', x: mk((i, j) => ((i + j) % 2 === 0 ? String(rnd() * 100) : rnd() * 100)) })
    for (let seed of [11, 12, 13]) {
        let r = mkRnd(seed * 7919 + m * 131 + n)
        cs.push({ name: `rnd${seed}`, x: mk(() => r()) })
    }

    return cs
}


export { lens1d, shapes2d, mkRnd, positions, cases1d, cases2d }
