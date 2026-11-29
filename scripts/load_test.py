"""동시 접속 시험: 가상 사용자 N명이 동시에 10턴 체험을 진행한다.

실행: backend/.venv/bin/python scripts/load_test.py --users 10
주의: 서버가 실제 AI 모드면 Gemini 요금이 나간다(1명 1판 약 9~10회 호출).
      대화가 서버 DB에 쌓이므로 `hackathon.sh start --rehearsal` 또는 `--mock`에서 돌린다.
대상 주소를 생략하면 hackathon.sh가 만든 공개 주소를 쓴다.
"""

from __future__ import annotations

import argparse
import asyncio
import collections
import pathlib
import time
import uuid

import httpx

ROOT = pathlib.Path(__file__).resolve().parents[1]
SCENE_SETS = {"puruma": "puruma_draft_v1", "fridge": "scenario_draft_v1", "cloud": "scenario_draft_v1"}


async def play(http, user: int, project: str, turns: int, pause: float, stats: dict) -> None:
    try:
        session = (await http.post("/api/sessions", json={"display_name": f"부하{user}"})).raise_for_status().json()
        headers = {"X-Personal-Code": session["personal_code"]}
        scene_set = SCENE_SETS[project]
        conversation = (await http.post("/api/story-chat/conversations", json={"project": project, "scene_set": scene_set}, headers=headers)).raise_for_status().json()
        base = f"/api/story-chat/conversations/{conversation['conversation_id']}"
        scenes = (await http.get(f"/api/story-chat/scene-sets/{project}/{scene_set}")).raise_for_status().json()["scenes"]
        for scene in scenes[:turns]:
            body = {"request_id": uuid.uuid4().hex, "turn": scene["turn"]}
            if scene["input_mode"] == "none":
                path = "/fixed-turns"
            else:
                path = "/turns"
                if scene["choices"]:
                    choice = scene["choices"][user % len(scene["choices"])]
                    body["input"] = {"text": choice["label"], "choice_id": choice["choice_id"]}
                else:
                    body["input"] = {"text": "좋아, 같이 할게!"}
            await asyncio.sleep(pause)
            started = time.perf_counter()
            response = await http.post(base + path, json=body, headers=headers)
            if response.status_code != 200:
                stats["errors"][f"HTTP {response.status_code}"] += 1
                return
            if path == "/turns":
                stats["latency"].append(time.perf_counter() - started)
            stats["providers"][response.json()["provider"]] += 1
        stats["finished"] += 1
    except Exception as exc:  # 한 명의 실패가 전체 시험을 멈추지 않게 한다.
        stats["errors"][type(exc).__name__] += 1


async def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--users", type=int, default=5)
    parser.add_argument("--project", choices=[*SCENE_SETS, "mix"], default="mix")
    parser.add_argument("--turns", type=int, choices=range(1, 11), default=10)
    parser.add_argument("--pause", type=float, default=3.0, help="한 사람이 다음 입력까지 쉬는 초")
    parser.add_argument("--base-url")
    args = parser.parse_args()
    url_file = ROOT / ".hackathon" / "url"
    base = args.base_url or (url_file.read_text().strip() if url_file.exists() else "")
    if not base:
        parser.error("--base-url을 지정하거나 hackathon.sh start를 먼저 실행하세요.")

    stats = {"providers": collections.Counter(), "errors": collections.Counter(), "latency": [], "finished": 0}
    projects = list(SCENE_SETS)
    started = time.perf_counter()
    limits = httpx.Limits(max_connections=args.users + 5)
    async with httpx.AsyncClient(base_url=base, timeout=180, limits=limits) as http:
        await asyncio.gather(*(
            play(http, user, projects[user % 3] if args.project == "mix" else args.project, args.turns, args.pause, stats)
            for user in range(args.users)
        ))

    latency = sorted(stats["latency"])
    print(f"대상: {base}")
    print(f"동시 {args.users}명, 완주 {stats['finished']}명, 총 {time.perf_counter() - started:.1f}초")
    if latency:
        pick = lambda q: latency[min(len(latency) - 1, int(len(latency) * q))]
        print(f"턴 응답(초): 중간값 {pick(0.5):.1f} / 95% {pick(0.95):.1f} / 최대 {latency[-1]:.1f}")
    print("응답 공급자:", dict(stats["providers"]), "(fallback = AI 실패로 고정 대사)")
    print("오류:", dict(stats["errors"]) or "없음")
    return 0 if stats["finished"] == args.users else 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
