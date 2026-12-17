import { ParseJSONResultsPlugin } from '../../../dist/index.js'
import { createQueryId } from '../../../dist/util/query-id.js'
import { expect } from './test-setup.js'
import { createSandbox, type SinonSpy } from 'sinon'
import merge from 'prototype-pollution-vulnerable-lodash.merge-dont-upgrade'

describe('ParseJSONResultsPlugin', () => {
  describe("when `objectStrategy` is 'create'", () => {
    let plugin: ParseJSONResultsPlugin

    beforeEach(() => {
      plugin = new ParseJSONResultsPlugin({ objectStrategy: 'create' })
    })

    it('should parse JSON results that contain readonly arrays/objects', async () => {
      await plugin.transformResult({
        queryId: createQueryId(),
        result: {
          rows: [
            Object.freeze({
              id: 1,
              carIds: Object.freeze([1, 2, 3]),
              metadata: JSON.stringify({ foo: 'bar' }),
            }),
          ],
        },
      })
    })
  })

  describe('when a detected JSON string fails to parse', () => {
    const sandbox = createSandbox()
    let errorSpy: SinonSpy

    beforeEach(() => {
      errorSpy = sandbox.stub(console, 'error')
    })

    afterEach(() => {
      sandbox.restore()
    })

    it('should log the error with `console.error` by default', async () => {
      const plugin = new ParseJSONResultsPlugin()

      const {
        rows: [row],
      } = await plugin.transformResult({
        queryId: createQueryId(),
        result: { rows: [{ code: '{51196F13-6AD0-C1B8-E2B4-A1F9AE17003E}' }] },
      })

      expect(row).to.eql({ code: '{51196F13-6AD0-C1B8-E2B4-A1F9AE17003E}' })
      expect(errorSpy.calledOnce).to.be.true
      expect(errorSpy.firstCall.args[0]).to.be.instanceOf(SyntaxError)
    })

    it('should call `onParseError` instead of `console.error`', async () => {
      const onParseError = sandbox.spy()
      const plugin = new ParseJSONResultsPlugin({ onParseError })

      const {
        rows: [row],
      } = await plugin.transformResult({
        queryId: createQueryId(),
        result: {
          rows: [{ code: '{51196F13-6AD0-C1B8-E2B4-A1F9AE17003E}' }],
        },
      })

      expect(row).to.eql({ code: '{51196F13-6AD0-C1B8-E2B4-A1F9AE17003E}' })
      expect(errorSpy.called).to.be.false
      expect(onParseError.calledOnce).to.be.true
      expect(onParseError.firstCall.args[0]).to.be.instanceOf(SyntaxError)
      expect(onParseError.firstCall.args.slice(1)).to.eql([
        '{51196F13-6AD0-C1B8-E2B4-A1F9AE17003E}',
        '$[0]."code"',
      ])
    })

    it('should throw instead of calling `onParseError` when `shouldParse` is provided', async () => {
      const onParseError = sandbox.spy()
      const plugin = new ParseJSONResultsPlugin({
        onParseError,
        shouldParse: () => true,
      })

      await expect(
        plugin.transformResult({
          queryId: createQueryId(),
          result: {
            rows: [{ code: '{51196F13-6AD0-C1B8-E2B4-A1F9AE17003E}' }],
          },
        }),
      ).to.be.rejectedWith(SyntaxError)

      expect(onParseError.called).to.be.false
    })
  })

  it('should omit dangerious keys when JSON parsing, denying prototype pollution downstream', async () => {
    const plugin = new ParseJSONResultsPlugin({ objectStrategy: 'create' })

    const maliciousRow = {
      id: 1,
      __proto__: JSON.stringify({ isAdmin: true }),
      joe: JSON.stringify({
        age: 30,
        __proto__: { isAdmin: true },
        constructor: JSON.stringify({
          prototype: { isAdmin: true },
          true: false,
        }),
        joe: JSON.stringify({
          __proto__: { isAdmin: true },
          true: false,
        }),
      }),
      constructor: JSON.stringify({
        prototype: { isAdmin: true },
        true: false,
        __proto__: { isAdmin: true },
      }),
      prototype: JSON.stringify({
        isAdmin: true,
        __proto__: { isAdmin: true },
      }),
    }

    const {
      rows: [rowParsedByPlugin],
    } = await plugin.transformResult({
      queryId: createQueryId(),
      result: {
        rows: [maliciousRow],
      },
    })

    const mergedWithRowParsedByPlugin = merge({}, rowParsedByPlugin)

    expect((mergedWithRowParsedByPlugin as any).isAdmin).to.be.undefined
  })
})
