# 청중 접속 실행 안내

이 맥에서 앱을 실행하고 Cloudflare 임시 터널로 공개한다. 명령은 저장소 루트에서 실행한다.

## 미리 준비

- `brew install cloudflared`, `frontend`의 `npm install`, `backend/.venv` 설치
- `backend/.env`: `SECRET_KEY`(32자 이상), `GEMINI_API_KEY`
- Qwen은 쓰지 않는다(2026-11-29 결정): `FRIDGE_QWEN_DIALOGUE_ENABLED=false`
- Gemini 선불 결제(자동 충전 끔)

## 연습 (행사 전날)

```bash
scripts/hackathon.sh start --rehearsal
```

```bash
backend/.venv/bin/python scripts/load_test.py --users 5
```

`--users`를 10, 20으로 늘려 다시 실행한다. 실제 AI라 요금이 나간다(1명 1판 약 $0.013).
`fallback`이 많으면 분당 한도를 넘은 것이다. AI 없이 접속만 볼 때는 `start --mock`.

## 행사 당일

1. 전원을 연결하고 앱을 켠다.

```bash
scripts/hackathon.sh start
```

2. 관리자 계정을 만든다(처음 한 번, 비밀번호는 직접 입력).

```bash
scripts/hackathon.sh admin mingle
```

3. 휴대폰 **데이터망**으로 접속 주소를 열어 세 작품을 한 턴씩 확인한다.
4. QR을 연다.

```bash
scripts/hackathon.sh qr
```

5. 20~30분마다 상태를 본다.

```bash
scripts/hackathon.sh status
```

## 문제가 생기면

| 증상 | 할 일 |
|---|---|
| 앱이 이상하거나 꺼짐 | `scripts/hackathon.sh start` 다시 실행 (주소 유지) |
| 고정 대사가 계속 늘어남 | `status`의 reason 확인. `provider_quota_*`는 한도, `402`는 잔액 부족 |
| 외부 접속 실패 | 와이파이 대신 휴대폰 핫스팟을 써 본다. 그래도 안 되면 `stop` 후 `start` (**주소가 바뀌어 QR을 다시 만들어야 함**) |

## 지켜야 할 것

- **QR을 배포한 뒤에는 `stop`을 실행하지 않는다.** 터널을 다시 만들면 주소가 바뀐다. 맥을 재시작해도 바뀐다.
- 맥 덮개를 닫지 않는다. 전원을 연결해 둔다.
- 행사 중에는 코드를 고치지 않는다. `start`는 현재 코드로 화면을 다시 빌드한다.
- 관리자 주소도 공개되어 있으므로 긴 비밀번호를 쓴다. 요청 횟수 제한은 없다.
- 행사가 끝나면 `scripts/hackathon.sh stop`.

## 데이터

| 모드 | DB (`backend/data/`, git 제외) |
|---|---|
| `start` | `hackathon.db` |
| `start --rehearsal` | `hackathon-rehearsal.db` |
| `start --mock` | `hackathon-mock.db` |

대화와 통계가 이 파일에 쌓인다. 로그·QR은 `.hackathon/`에 있다.
외부에는 화면과 `/api/health`, `/api/sessions`, `/api/story-chat`, `/api/events`, `/api/admin`만 열린다.
