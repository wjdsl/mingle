#!/usr/bin/env bash
# 청중 접속용 실행 스크립트: 이 맥에서 앱을 실행하고 Cloudflare 임시 터널로 공개한다.
# 사용법은 scripts/HACKATHON.md. 비밀값(backend/.env)은 출력하지 않는다.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"
RUN="$ROOT/.hackathon"          # PID·로그·QR. git 제외
PY="$BACKEND/.venv/bin/python"
API_PORT=8000                   # frontend/vite.config.ts의 API_TARGET과 같아야 한다
WEB_PORT=4173
MODE=real                       # real | rehearsal | mock
NO_QWEN=0

usage() {
  cat <<'EOF'
사용법: scripts/hackathon.sh <명령>

  start [--no-qwen] [--rehearsal | --mock]
                  터널(이미 있으면 유지)과 앱을 켠다. 다시 실행하면 앱만 재시작한다.
                  --no-qwen    냉장고 대사도 Gemini만 사용
                  --rehearsal  실제 AI, 연습용 DB (본 행사 통계와 분리)
                  --mock       AI 호출 없음(비용 0), 시험용 DB
  status          실행 상태, 접속 주소, AI 실패 횟수
  qr              접속 주소 QR 이미지를 만들어 연다
  admin <아이디>   관리자 계정 만들기(비밀번호는 직접 입력)
  stop            터널과 앱을 모두 끈다 (접속 주소가 사라진다)
EOF
}

die() { echo "오류: $*" >&2; exit 1; }

pattern_of() {
  case "$1" in
    api) echo "uvicorn app.main:app" ;;
    web) echo "vite preview" ;;
    tunnel) echo "cloudflared tunnel" ;;
    awake) echo "caffeinate" ;;
  esac
}

alive() {
  local pid
  pid="$(cat "$RUN/$1.pid" 2>/dev/null || true)"
  [ -n "$pid" ] && ps -p "$pid" -o command= 2>/dev/null | grep -q -- "$(pattern_of "$1")"
}

stop_one() {
  if alive "$1"; then
    local pid i
    pid="$(cat "$RUN/$1.pid")"
    kill "$pid" 2>/dev/null || true
    for i in 1 2 3 4 5 6 7 8 9 10; do alive "$1" || break; sleep 1; done
    alive "$1" && kill -9 "$pid" 2>/dev/null || true
  fi
  rm -f "$RUN/$1.pid"
}

port_free() {
  ! lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1 || die "$1 포트를 다른 프로그램이 쓰고 있어요. 개발 서버를 끄고 다시 실행하세요."
}

# backend/.env의 값. 화면에 출력하지 말 것.
env_value() {
  grep -E "^$1=" "$BACKEND/.env" 2>/dev/null | tail -1 | cut -d= -f2- | sed -e 's/[[:space:]]*$//' -e 's/^"\(.*\)"$/\1/' -e "s/^'\(.*\)'$/\1/" || true
}

db_url() {
  case "$1" in
    real) echo "sqlite+aiosqlite:///$BACKEND/data/hackathon.db" ;;
    rehearsal) echo "sqlite+aiosqlite:///$BACKEND/data/hackathon-rehearsal.db" ;;
    mock) echo "sqlite+aiosqlite:///$BACKEND/data/hackathon-mock.db" ;;
  esac
}

qwen_enabled() {
  [ "$MODE" != mock ] && [ "$NO_QWEN" = 0 ] || return 1
  case "$(env_value FRIDGE_QWEN_DIALOGUE_ENABLED | tr '[:upper:]' '[:lower:]')" in
    true|1|yes|on) return 0 ;;
    *) return 1 ;;
  esac
}

qwen_health() {
  local url
  url="$(env_value QWEN_API_URL)"
  [ -n "$url" ] && curl -fsS -m 8 "${url%/}/health" >/dev/null 2>&1
}

preflight() {
  [ -x "$PY" ] || die "backend/.venv가 없어요. backend/README.md의 설치 절차를 먼저 실행하세요."
  [ -x "$FRONTEND/node_modules/.bin/vite" ] || die "frontend에서 npm install을 먼저 실행하세요."
  command -v cloudflared >/dev/null || die "cloudflared가 없어요: brew install cloudflared"
  [ -f "$BACKEND/.env" ] || die "backend/.env가 없어요."
  local secret
  secret="$(env_value SECRET_KEY)"
  [ "${#secret}" -ge 32 ] || die "backend/.env의 SECRET_KEY를 32자 이상으로 설정하세요."
  if [ "$MODE" != mock ]; then
    [ -n "$(env_value GEMINI_API_KEY)" ] || die "backend/.env에 GEMINI_API_KEY가 없어요."
  fi
  if qwen_enabled; then
    [ -n "$(env_value QWEN_API_URL)" ] && [ -n "$(env_value QWEN_API_KEY)" ] || die "Qwen을 쓰려면 QWEN_API_URL, QWEN_API_KEY가 필요해요. 없이 켜려면 --no-qwen."
  fi
}

wait_http() { # URL 최대초
  local i
  for ((i = 0; i < $2; i++)); do
    curl -fsS -m 3 "$1" >/dev/null 2>&1 && return 0
    sleep 1
  done
  return 1
}

start_tunnel() {
  if alive tunnel && [ -s "$RUN/url" ]; then
    echo "터널 유지: $(cat "$RUN/url")"
    return
  fi
  stop_one tunnel
  rm -f "$RUN/url"
  nohup cloudflared tunnel --no-autoupdate --url "http://127.0.0.1:$WEB_PORT" >"$RUN/tunnel.log" 2>&1 &
  echo $! >"$RUN/tunnel.pid"
  local i url=""
  for ((i = 0; i < 40; i++)); do
    url="$(grep -oE 'https://[a-z0-9]+(-[a-z0-9]+)+\.trycloudflare\.com' "$RUN/tunnel.log" | head -1 || true)"
    [ -n "$url" ] && break
    sleep 1
  done
  [ -n "$url" ] || { stop_one tunnel; die "터널 주소를 받지 못했어요. $RUN/tunnel.log 확인 (인터넷 연결 또는 와이파이 차단)."; }
  echo "$url" >"$RUN/url"
  echo "터널 생성: $url"
}

start_api() {
  local provider=gemini qwen=false
  [ "$MODE" = mock ] && provider=mock
  qwen_enabled && qwen=true
  mkdir -p "$BACKEND/data"
  # 시작 점검(probe)을 끈다: 점검이 실패하면 서버가 조용히 Mock으로 바뀌기 때문이다.
  (
    cd "$BACKEND"
    exec env \
      DATABASE_URL="$(db_url "$MODE")" \
      LLM_PROVIDER="$provider" \
      FRIDGE_QWEN_DIALOGUE_ENABLED="$qwen" \
      LLM_PROBE_ON_STARTUP=false \
      SEED_ON_STARTUP=false \
      LLM_FAILURE_LOG_FILE="$RUN/llm-failures-$MODE.log" \
      nohup "$PY" -m uvicorn app.main:app --host 127.0.0.1 --port "$API_PORT" >>"$RUN/api.log" 2>&1
  ) &
  echo $! >"$RUN/api.pid"
  wait_http "http://127.0.0.1:$API_PORT/api/health" 40 || die "백엔드가 켜지지 않았어요. $RUN/api.log 확인"
}

start_web() {
  echo "화면 빌드 중..."
  # 화면은 기대하는 AI 공급자를 서버에 알리고, 서버가 다르면 503이 난다. 서버 모드와 맞춰 빌드한다.
  local client=api
  [ "$MODE" = mock ] && client=scenario-mock
  (
    cd "$FRONTEND"
    VITE_STORY_CLIENT="$client" VITE_PURUMA_CLIENT="$client" VITE_SITE_URL="$(cat "$RUN/url")" npm run build >"$RUN/build.log" 2>&1
  ) || die "빌드 실패. $RUN/build.log 확인"
  (
    cd "$FRONTEND"
    exec nohup ./node_modules/.bin/vite preview >>"$RUN/web.log" 2>&1
  ) &
  echo $! >"$RUN/web.pid"
  wait_http "http://127.0.0.1:$WEB_PORT/api/health" 30 || die "화면 서버가 켜지지 않았어요. $RUN/web.log 확인"
}

make_qr() {
  [ -s "$RUN/url" ] || die "터널이 없어요. 먼저 start를 실행하세요."
  swift "$ROOT/scripts/make_qr.swift" "$(cat "$RUN/url")/" "$RUN/qr.png"
}

cmd_start() {
  while [ $# -gt 0 ]; do
    case "$1" in
      --no-qwen) NO_QWEN=1 ;;
      --rehearsal) MODE=rehearsal ;;
      --mock) MODE=mock ;;
      *) die "알 수 없는 옵션: $1" ;;
    esac
    shift
  done
  mkdir -p "$RUN"
  echo '*' >"$RUN/.gitignore"
  preflight
  stop_one web
  stop_one api
  port_free "$API_PORT"
  port_free "$WEB_PORT"
  start_tunnel
  echo "$MODE" >"$RUN/mode"
  start_api
  start_web
  if ! alive awake; then
    nohup caffeinate -dims >/dev/null 2>&1 &
    echo $! >"$RUN/awake.pid"
  fi

  local url
  url="$(cat "$RUN/url")"
  echo "외부 접속 확인 중..."
  sleep 5
  if wait_http "$url/api/health" 30; then
    echo "외부 접속: 정상"
  else
    echo "주의: 이 맥에서 공개 주소 확인에 실패했어요. 휴대폰 데이터망으로 열어 보세요."
  fi
  if qwen_enabled; then
    if qwen_health; then echo "Qwen 서버: 응답함"
    else echo "주의: Qwen 서버가 응답하지 않아요. 냉장고 대사는 Gemini 원본이 나갑니다. Colab을 확인하세요."
    fi
  else
    echo "Qwen: 사용 안 함"
  fi
  make_qr >/dev/null 2>&1 || echo "주의: QR 생성 실패 (scripts/hackathon.sh qr로 다시 시도)"
  echo
  echo "접속 주소 : $url"
  echo "관리자    : $url/#/admin"
  echo "QR 이미지 : $RUN/qr.png"
  case "$MODE" in
    real) echo "모드      : 본 행사 (실제 AI, hackathon.db)" ;;
    rehearsal) echo "모드      : 연습 (실제 AI, 연습용 DB) — 행사 전에 옵션 없이 start를 다시 실행하세요" ;;
    mock) echo "모드      : 시험 (AI 호출 없음) — 행사 전에 옵션 없이 start를 다시 실행하세요" ;;
  esac
}

cmd_status() {
  local name
  for name in tunnel api web awake; do
    if alive "$name"; then echo "$name: 실행 중"; else echo "$name: 꺼짐"; fi
  done
  [ -f "$RUN/mode" ] && echo "모드: $(cat "$RUN/mode")"
  if [ -s "$RUN/url" ]; then
    echo "접속 주소: $(cat "$RUN/url")"
    if curl -fsS -m 8 "$(cat "$RUN/url")/api/health" >/dev/null 2>&1; then echo "외부 접속: 정상"; else echo "외부 접속: 실패"; fi
  fi
  curl -fsS -m 3 "http://127.0.0.1:$API_PORT/api/health" 2>/dev/null | "$PY" -c 'import json,sys; llm=json.load(sys.stdin)["llm"]; print("AI:", llm["provider"], llm["chat_model"])' 2>/dev/null || true
  if [ -f "$BACKEND/.env" ] && [ -n "$(env_value QWEN_API_URL)" ]; then
    if qwen_health; then echo "Qwen 서버: 응답함"; else echo "Qwen 서버: 응답 없음"; fi
  fi
  local log
  log="$RUN/llm-failures-$(cat "$RUN/mode" 2>/dev/null || echo real).log"
  if [ -f "$log" ]; then
    echo "고정 대사로 넘어간 턴(누적): $(grep -c '고정 대사로 진행' "$log" || true)"
    grep '고정 대사로 진행' "$log" | grep -oE 'reason=[^ ]+' | sort | uniq -c | sort -rn | head -5 || true
  fi
  # Qwen 대사 실패(app.services.story_dialogue)는 AI 실패 로그가 아니라 서버 로그에 남는다.
  if [ -f "$RUN/api.log" ]; then
    echo "Qwen 대신 Gemini 대사를 쓴 횟수(누적): $(grep -c 'Qwen 대사 대체 실패' "$RUN/api.log" || true)"
    grep 'Qwen 대사 대체 실패' "$RUN/api.log" | grep -oE 'reason=[^ ]+' | sort | uniq -c | sort -rn | head -3 || true
  fi
}

cmd_admin() {
  [ $# -ge 1 ] || die "아이디를 입력하세요: scripts/hackathon.sh admin <아이디>"
  local mode
  mode="$(cat "$RUN/mode" 2>/dev/null || echo real)"
  echo "대상 DB: $mode"
  cd "$BACKEND"
  DATABASE_URL="$(db_url "$mode")" "$PY" -m scripts.create_admin --id "$@"
}

command="${1:-}"
[ $# -gt 0 ] && shift
case "$command" in
  start) cmd_start "$@" ;;
  status) cmd_status ;;
  qr) make_qr && open "$RUN/qr.png" ;;
  admin) cmd_admin "$@" ;;
  stop)
    for name in web api tunnel awake; do stop_one "$name"; done
    rm -f "$RUN/url" "$RUN/qr.png"
    echo "모두 종료했어요. 대화·통계 DB는 backend/data/에 남아 있습니다."
    ;;
  *) usage ;;
esac
