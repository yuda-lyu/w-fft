import assert from 'assert'


//assertClose, 兩同形結構(巢狀陣列、物件)之數值葉須皆為有限數且差<=tol, 非數值葉以嚴格相等比; 供以逐位相等釘住浮點末位之基準改為容差比對
function assertClose(actual, expected, tol, path = 'res') {
    if (typeof expected === 'number') {
        assert.ok(typeof actual === 'number' && Math.abs(actual - expected) <= tol, `${path}: actual=${actual}, expected=${expected}, tol=${tol}`)
        return
    }
    if (Array.isArray(expected)) {
        assert.ok(Array.isArray(actual), `${path}: not an array`)
        assert.strict.deepStrictEqual(actual.length, expected.length, `${path}: length`)
        expected.forEach((v, i) => assertClose(actual[i], v, tol, `${path}[${i}]`))
        return
    }
    if (expected !== null && typeof expected === 'object') {
        assert.strict.deepStrictEqual(Object.keys(actual), Object.keys(expected), `${path}: keys`)
        for (let k of Object.keys(expected)) {
            assertClose(actual[k], expected[k], tol, `${path}.${k}`)
        }
        return
    }
    assert.strict.deepStrictEqual(actual, expected, path)
}


export default assertClose
