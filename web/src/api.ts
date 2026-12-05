import { FAKE, fakeApi } from "./fakeEvents";
import type { CallBundle, CashAppResponse, EndCallResponse, FraudReport, PayeeHold, TurnRequest, TurnResponse } from "@ploy/shared";

async function http<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

export const api = {
  listCalls: (): Promise<CallBundle[]> => (FAKE ? fakeApi.listCalls() : http("GET", "/api/calls")),
  endCall: (callId: string): Promise<EndCallResponse> => (FAKE ? fakeApi.endCall(callId) : http("POST", `/api/call/${callId}/end`)),
  approveReport: (callId: string): Promise<FraudReport> =>
    FAKE ? fakeApi.approveReport(callId) : http("POST", `/api/calls/${callId}/report/approve`),
  releaseHold: (holdId: string): Promise<PayeeHold> =>
    FAKE ? fakeApi.releaseHold(holdId) : http("POST", `/api/bank/holds/${holdId}/release`),
  cashapp: (payee: string, amount: number): Promise<CashAppResponse> =>
    FAKE ? fakeApi.cashapp(payee, amount) : http("POST", "/api/bank/cashapp", { payee, amount }),
  reset: (): Promise<{ ok: true }> => (FAKE ? fakeApi.reset() : http("POST", "/api/demo/reset")),
  sendTurn: (callId: string, req: TurnRequest): Promise<TurnResponse> =>
    FAKE ? fakeApi.sendTurn(callId, req) : http("POST", `/api/call/${callId}/turn`, req),
};
