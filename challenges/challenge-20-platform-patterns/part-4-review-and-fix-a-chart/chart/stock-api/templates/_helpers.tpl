{{/*
The full name of the release's objects: the release name and the chart name, cut to 63 characters.
*/}}
{{- define "stock-api.fullname" -}}
{{- printf "%s-%s" .Release.Name .Chart.Name | trunc 63 | trimSuffix "-" }}
{{- end }}
