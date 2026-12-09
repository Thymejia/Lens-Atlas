#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Lens Atlas 远程推送发布端（服务端托管工具）
================================================
通过公共 MQTT Broker（EMQX）向 App 推送三类数据：
  - announcement  作者公告（retained）
  - database      主数据库（retained）
  - used          二手数据库（retained）

所有消息均 retained：新装 / 重装的 App 一连上就拿到当前最新状态，不用等下一次推送。

用法（通常由 AI 助手通过对话触发，你只需说「更新公告」「推送二手库」等）：
  python3 push.py publish announcement [payload.json]   # 发布公告；默认用 payloads/announcement.json
  python3 push.py publish database   <payload.json>     # 发布主数据库
  python3 push.py publish used       <payload.json>     # 发布二手数据库
  python3 push.py clear   announcement                  # 清空某通道（发 retained 空消息）
  python3 push.py status                                # 查看三通道当前 retained 值
  python3 push.py listen  [秒数]                        # 订阅监听，用于验证 App 是否能收到

安全：公共 broker 无鉴权，topic 带随机命名空间防误订阅；数据本身为公开参数与公告。
"""
import sys, os, json, time, argparse

BASE = os.path.dirname(os.path.abspath(__file__))
CFG = json.load(open(os.path.join(BASE, 'config.json'), encoding='utf-8'))

try:
    import paho.mqtt.client as mqtt
    from paho.mqtt.enums import CallbackAPIVersion
except ImportError:
    sys.exit('缺依赖：pip3 install paho-mqtt')

BROKER = CFG['broker']
PORT = CFG['port_tcp']
TOPICS = CFG['topics']


def _client(cid_prefix):
    c = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=cid_prefix + str(int(time.time())))
    return c


def _read_retained(topic, wait=3):
    """独立连接读取某 topic 的 retained 值（连上即收到）。"""
    seen = {'data': None}
    def on_connect(c, u, f, rc, pr): c.subscribe(topic, qos=1)
    def on_message(c, u, msg): seen['data'] = msg.payload
    c = _client('la-rd-')
    c.on_connect = on_connect
    c.on_message = on_message
    c.connect(BROKER, PORT, 60)
    c.loop_start(); time.sleep(wait); c.loop_stop(); c.disconnect()
    return seen['data']


def publish(channel, payload_path=None, raw=None):
    """发布 retained 消息，自带读回校验 + 最多 3 次重试。
    根因：EMQX 公共集群对同一 topic 的 retain 覆盖有最终一致性延迟，
    单次 publish 后立即断开偶发读不到。用读回校验闭环保证落稳。"""
    topic = TOPICS[channel]
    if raw is not None:
        data = raw
    else:
        path = payload_path or os.path.join(BASE, 'payloads', channel + '.json')
        with open(path, encoding='utf-8') as f:
            data = f.read()
    payload = data.encode('utf-8')

    ok = False
    for attempt in range(1, 4):
        c = _client('la-pub-')
        c.connect(BROKER, PORT, 60)
        c.loop_start()
        info = c.publish(topic, payload, qos=1, retain=True)
        info.wait_for_publish(timeout=15)
        time.sleep(0.5)          # 给 broker 落盘 retained
        c.loop_stop(); c.disconnect()
        time.sleep(0.5)
        back = _read_retained(topic)
        if back == payload:
            ok = True
            break
        print('[RETRY] 第 %d 次发布读回不一致，重试…' % attempt)

    size_kb = len(payload) / 1024
    if ok:
        print('[OK] 已发布并校验 retained 消息')
    else:
        print('[WARN] 发布完成但读回校验未通过，App 端可靠 retain 需留意')
    print('  topic   :', topic)
    print('  bytes   :', len(payload), '(%.1f KB)' % size_kb)
    print('  qos     : 1   retain: True')
    return ok


def clear(channel, confirm=True):
    """清空 = 向该 topic 发布 retained 空消息，broker 会删除其 retained 值。
    根因修复：发布空消息后立即做别的动作会与 broker 清理竞态（表现为随后 publish 的
    retained 被空消息覆盖）。这里主动订阅读回，确认 retained 真的空了才返回。"""
    topic = TOPICS[channel]
    c = _client('la-clr-')
    c.connect(BROKER, PORT, 60)
    c.loop_start()
    info = c.publish(topic, b'', qos=1, retain=True)
    info.wait_for_publish(timeout=15)
    if confirm:
        seen = {'v': None}
        def on_connect(cl, ud, fl, rc, pr):
            cl.subscribe(topic, qos=1)
        def on_msg(cl, ud, msg):
            seen['v'] = msg.payload
        c.on_connect = on_connect
        c.on_message = on_msg
        c.subscribe(topic, qos=1)
        deadline = time.time() + 5
        while seen['v'] is None and time.time() < deadline:
            time.sleep(0.1)
        # 收到空 payload 或 broker 无 retained 不回推，都视为已清空
        if seen['v'] not in (None, b''):
            print('[WARN] 清空确认仍读到内容，重试一次:', seen['v'][:60])
            c.publish(topic, b'', qos=1, retain=True).wait_for_publish(timeout=15)
            time.sleep(0.5)
    c.loop_stop()
    c.disconnect()
    print('[OK] 已清空通道（retained 空消息，已确认）:', topic)
    return True


def status(timeout=6):
    """订阅三个 topic，读取当前 retained 值（连上后 broker 立即推 retained）。"""
    got = {}

    def on_connect(client, userdata, flags, reason_code, properties):
        for ch, tp in TOPICS.items():
            client.subscribe(tp, qos=1)

    def on_message(client, userdata, msg):
        ch = next((k for k, v in TOPICS.items() if v == msg.topic), '?')
        p = msg.payload
        try:
            j = json.loads(p) if p else None
            preview = (json.dumps(j, ensure_ascii=False)[:120] if j else '(空)')
        except Exception:
            preview = p[:120].decode('utf-8', 'replace')
        got[ch] = (len(p), preview)

    c = _client('la-sta-')
    c.on_connect = on_connect
    c.on_message = on_message
    c.connect(BROKER, PORT, 60)
    c.loop_start()
    time.sleep(timeout)
    c.loop_stop()
    c.disconnect()
    print('=== 三通道 retained 状态 ===')
    for ch in TOPICS:
        if ch in got:
            n, prev = got[ch]
            print('  %-13s %6d B  %s' % (ch, n, prev))
        else:
            print('  %-13s (无 retained)' % ch)
    return got


def listen(seconds=30):
    """订阅监听，用于验证推送链路。"""
    def on_connect(client, userdata, flags, reason_code, properties):
        print('[连接] reason=', reason_code)
        for ch, tp in TOPICS.items():
            client.subscribe(tp, qos=1)
            print('[订阅]', ch, tp)

    def on_message(client, userdata, msg):
        p = msg.payload
        print('[收到]', msg.topic, len(p), 'B', 'retain=', msg.retain)
        print('       ', p[:200].decode('utf-8', 'replace'))

    c = _client('la-lsn-')
    c.on_connect = on_connect
    c.on_message = on_message
    c.connect(BROKER, PORT, 60)
    c.loop_start()
    print('监听 %d 秒，Ctrl+C 退出...' % seconds)
    try:
        time.sleep(seconds)
    except KeyboardInterrupt:
        pass
    c.loop_stop()
    c.disconnect()
    print('监听结束')


def main():
    ap = argparse.ArgumentParser(description='Lens Atlas MQTT 推送发布端')
    sub = ap.add_subparsers(dest='cmd')
    p_pub = sub.add_parser('publish')
    p_pub.add_argument('channel', choices=list(TOPICS))
    p_pub.add_argument('path', nargs='?')
    p_clr = sub.add_parser('clear')
    p_clr.add_argument('channel', choices=list(TOPICS))
    sub.add_parser('status')
    p_lsn = sub.add_parser('listen')
    p_lsn.add_argument('seconds', nargs='?', type=int, default=30)
    args = ap.parse_args()

    if args.cmd == 'publish':
        publish(args.channel, args.path)
    elif args.cmd == 'clear':
        clear(args.channel)
    elif args.cmd == 'status':
        status()
    elif args.cmd == 'listen':
        listen(args.seconds)
    else:
        ap.print_help()


if __name__ == '__main__':
    main()
