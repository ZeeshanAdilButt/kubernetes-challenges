{{- define "daftar-api.selectorLabels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{- define "daftar-api.labels" -}}
{{ include "daftar-api.selectorLabels" . }}
app.kubernetes.io/version: {{ .Values.env.VERSION | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ .Chart.Name }}-{{ .Chart.Version }}
kc.lab: "23-4"
{{- end }}
