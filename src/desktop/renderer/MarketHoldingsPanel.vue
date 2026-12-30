<!-- @doc: knowledge/semantic/design/Desktop.md#91-국내미국-보유와-잔고-예시 -->
<script setup lang="ts">
import { computed } from "vue";
import type { MarketSnapshot } from "../main/contract";
import { formatAccountMoney, formatKrwEquivalent, formatKst } from "./dashboard";

const props = defineProps<{ snapshot: MarketSnapshot; asOf: string | null }>();
const rate = computed(() => formatKrwEquivalent("1", props.snapshot.usd_krw_rate));
const usEmpty = computed(() => !props.snapshot.positions.some((position) => position.market === "US"));
const balances = computed(() => (["KRW", "USD"] as const).map((currency) => {
  const row = props.snapshot.balances.find((balance) => balance.currency === currency);
  return { currency, cash: row?.cash ?? null, holdingsValue: row?.holdings_value ?? null };
}));
</script>

<template>
  <section class="panel markets">
    <div class="heading">
      <h2>통화별 잔고</h2>
      <p data-test="usd-krw-rate">환율 {{ rate === "조회 불가" ? rate : `1 USD = ${rate}` }}</p>
    </div>
    <div class="table-scroll" role="region" aria-label="통화별 잔고 표" tabindex="0">
      <table data-test="market-balances">
        <thead>
          <tr><th scope="col">통화</th><th scope="col" class="number">예수금</th><th scope="col" class="number">보유 평가액</th><th scope="col" class="number">원화 환산액</th></tr>
        </thead>
        <tbody>
          <tr v-for="row in balances" :key="row.currency">
            <th scope="row">{{ row.currency }}</th>
            <td class="number">{{ formatAccountMoney(row.cash, row.currency) }}</td>
            <td class="number">{{ formatAccountMoney(row.holdingsValue, row.currency) }}</td>
            <td class="number">{{ row.currency === "USD" ? formatKrwEquivalent(row.holdingsValue, snapshot.usd_krw_rate) : "—" }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="heading holdings-heading">
      <h2>보유 종목</h2>
      <div class="query-times">
        <span data-test="holdings-as-of">{{ snapshot.us_status === undefined ? "" : "국내 " }}조회 시각 {{ formatKst(asOf) }}</span>
        <span v-if="snapshot.us_status === 'ok'" data-test="us-holdings-as-of">미국 조회 시각 {{ formatKst(snapshot.us_as_of) }}</span>
      </div>
    </div>
    <p v-if="snapshot.us_status === 'broken'" class="market-note market-note--warn" data-test="us-holdings-unavailable">미국 보유 종목 조회 불가</p>
    <p v-else-if="snapshot.us_status === 'ok' && usEmpty && snapshot.positions.length" class="market-note" data-test="us-holdings-empty">미국 보유 종목 없음</p>
    <div v-if="snapshot.positions.length" class="table-scroll" role="region" aria-label="국내·미국 보유 종목 표" tabindex="0">
      <table class="holdings" data-test="market-holdings">
        <thead>
          <tr>
            <th scope="col">시장</th><th scope="col">종목명</th><th scope="col">티커</th><th scope="col">거래소</th>
            <th scope="col" class="number">수량</th><th scope="col">통화</th><th scope="col" class="number">평가액</th>
            <th scope="col" class="number">원화 환산액</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in snapshot.positions" :key="`${row.market}:${row.exchange ?? ''}:${row.symbol}`">
            <td><span class="market" :class="{ 'market--us': row.market === 'US' }">{{ row.market === "US" ? "미국" : "국내" }}</span></td>
            <td>{{ row.name?.trim() || row.symbol }}</td>
            <th scope="row">{{ row.symbol }}</th>
            <td>{{ row.exchange?.trim() || "조회 불가" }}</td>
            <td class="number">{{ row.quantity }}</td>
            <td>{{ row.currency }}</td>
            <td class="number">{{ formatAccountMoney(row.value, row.currency) }}</td>
            <td class="number">{{ row.currency === "USD" ? formatKrwEquivalent(row.value, snapshot.usd_krw_rate) : "—" }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else data-test="holdings-empty">보유 종목 없음</p>
  </section>
</template>

<style scoped>
.markets { min-width: 0; }
.heading { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 4px 16px; }
.heading h2, .heading p { margin: 0; }
.heading span, .heading p { font-size: 13px; color: #475569; }
.holdings-heading { margin-top: 18px; }
.query-times { display: flex; flex-wrap: wrap; gap: 4px 12px; }
.market-note { margin: 4px 0 0; font-size: 13px; color: #475569; }
.market-note--warn { color: #9a3412; }
.table-scroll { overflow-x: auto; margin-top: 6px; }
.table-scroll:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
.holdings { min-width: 560px; }
th, td { border-bottom: 1px solid #eef0f4; padding: 6px; text-align: left; }
thead th, .number { white-space: nowrap; }
.number { text-align: right; font-variant-numeric: tabular-nums; }
.market { display: inline-block; border-radius: 4px; padding: 2px 6px; background: #e2e8f0; color: #334155; white-space: nowrap; }
.market--us { background: #dbeafe; color: #1e40af; }
</style>
