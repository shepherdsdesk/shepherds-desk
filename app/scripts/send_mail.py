"""Shepherd's Desk 4.0 — 아침 요약 메일 보내기 (지메일 앱 비밀번호 사용, 추가 설치 없음)

필요한 GitHub 비밀값:
  GMAIL_USER          보내는 지메일 주소
  GMAIL_APP_PASSWORD  지메일 '앱 비밀번호' 16자리 (일반 비밀번호 아님)
  MAIL_TO             받는 주소 (비우면 GMAIL_USER 로 보냄)
"""
import json, os, smtplib, ssl, sys
from email.message import EmailMessage
from pathlib import Path

data = json.loads((Path(__file__).parent / 'mail.json').read_text(encoding='utf-8'))
if data.get('skip'):
    print('보낼 메일 없음 (자료 없음 또는 아침 알림 꺼짐)')
    sys.exit(0)

user = os.environ.get('GMAIL_USER', '').strip()
pw = os.environ.get('GMAIL_APP_PASSWORD', '').replace(' ', '').strip()
to = os.environ.get('MAIL_TO', '').strip() or user
if not user or not pw:
    print('GMAIL_USER / GMAIL_APP_PASSWORD 비밀값이 없어 메일은 건너뜁니다 (깨우기는 이미 완료)')
    sys.exit(0)

msg = EmailMessage()
msg['Subject'] = data['subject']
msg['From'] = f"목자의 책상 <{user}>"
msg['To'] = to
msg.set_content(data['text'])
msg.add_alternative(data['html'], subtype='html')

with smtplib.SMTP_SSL('smtp.gmail.com', 465, context=ssl.create_default_context(), timeout=30) as s:
    s.login(user, pw)
    s.send_message(msg)
print('아침 요약 메일을 보냈습니다')
