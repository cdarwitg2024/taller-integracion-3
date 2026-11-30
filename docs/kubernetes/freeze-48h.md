# Freeze de main, evidencia y ensayo HPA

Plan revisado el **29 de noviembre de 2026** y registro actualizado el **30 de noviembre de 2026** (America/Santiago).

## Evidencia del 30 de noviembre de 2026

- [PR #134](https://github.com/cdarwitg2024/taller-integracion-3/pull/134) integrado. `refs/heads/main` en el remoto apunta a `c80c2642601f99a32640af832819e90bdf48da6b`.
- La ventana de congelación del código se cuenta desde el merge, el **30 de noviembre a las 01:19:59**, hasta el **2 de diciembre a las 01:19:59**, hora de Santiago. El rollout de los tres microservicios se verificó posteriormente.
- Las tres imágenes se construyeron desde un archivo Git del SHA de `main`. La etiqueta OCI `org.opencontainers.image.revision` coincide con ese SHA. Docker Hub publicó los índices y Kubernetes fijó los manifiestos `linux/amd64` por digest.

| Servicio | Digest del índice publicado | Digest del Deployment y del Pod listo |
|---|---|---|
| `ms-cafeterias` | `sha256:f6ccbab333c3742a9c8048783a317ffa596cd5beafa1755844fbb5233337d8ed` | `sha256:18165fbbc3f250232ff999a62ce7eb60bfcc24d332b85c5410a98409215e5490` |
| `ms-menus` | `sha256:f5a9401aab674afd11a3ee82d002f2b35195b0bfb0702db41032043299fe728e` | `sha256:9f5443d5256efc8d736a514bd01157cdd998c85d0feca873e03649a9a19fee7a` |
| `ms-pedidos` | `sha256:cac0cea54104d49215f370148e662111a4d36f929870cc87d061c5a4eb95385a` | `sha256:5fb97eeac5dc241a1b51bcc0d361313aab59a48005e1518a34b5a6bddf286ca9` |

Cada Deployment tenía una réplica lista con el digest previsto y un solo Pod activo tras terminar el rollout. El corte de afiliaciones y la comparación del gateway activo con el manifiesto de `main` siguen pendientes. También queda pendiente probar un retiro real con el `ms-pedidos` desplegado.

## Estado previo al cierre

- Las referencias locales `main` y `origin/main` apuntaban a `7ebf5aa0803afa3d0a630e669a6ac99139829bd4`. `develop` y `origin/develop` apuntaban a `14bf9d32fd35823a65cc324aa500f4954f086305`. La comparación local encontró 4 commits exclusivos de `main` y 304 de `develop`. Confirmar las referencias remotas al preparar el PR.
- La corrección de auditoría QR/token está en `develop` desde `14bf9d3`. El operador aplicó la migración en Supabase Cloud y confirmó la existencia de la nueva función. El parche aislado de `ms-pedidos` (`983d2ee45d7059719e55ce795bd2dd0019e3454d`) pasó 156 pruebas y tiene una imagen construida localmente. La imagen no fue publicada y la prueba de una entrega real queda pendiente.
- El clúster tiene una réplica lista de `ms-pedidos` con su digest anterior. `ms-afiliados` tiene cero réplicas y no se observó un Deployment de `backend-node` en el namespace. Eso impide pasar el preflight de `CD Kubernetes` en el estado observado. [Inventario del clúster](estado-actual.md) · [Procedimiento de corte de afiliaciones](operacion/DESPLIEGUE.md)

## Secuencia de cierre

- [ ] Terminar/revisar cambios en la rama de trabajo; no incluir novedades ajenas al alcance.
- [ ] Ejecutar pruebas y build de la versión que se pretende entregar.
- [ ] Commit/push revisados y PR hacia develop; validar resultado integrado.
- [ ] Integrar develop a main antes del límite; registrar SHA completo.
- [ ] Construir desde ese SHA limpio, etiquetar por SHA, registrar digest y revisión OCI.
- [ ] Publicar/desplegar con autorización antes del freeze; comprobar Ready, endpoints y TLS.
- [ ] Verificar también RPC/RLS, voz y las configuraciones externas que use la demostración.
- [ ] Guardar evidencia, ensayar y no depender de cambios posteriores al freeze.

Al cerrar la versión, registrar en esta guía el SHA final, el run de publicación, el digest de cada imagen y las comprobaciones de producción que queden pendientes.

## Guion de lectura (1–2 minutos)

~~~powershell
git ls-remote origin refs/heads/main
git log -1 --oneline main
git status --short
kubectl -n student-cdarwitg get deploy -o custom-columns='NOMBRE:.metadata.name,IMAGEN:.spec.template.spec.containers[*].image,READY:.status.readyReplicas'
kubectl -n student-cdarwitg get rs
kubectl -n student-cdarwitg get pods -o custom-columns='POD:.metadata.name,OWNER:.metadata.ownerReferences[0].name,IMAGEN:.spec.containers[*].image,IMAGE_ID:.status.containerStatuses[*].imageID,READY:.status.containerStatuses[*].ready'
~~~

No hacer checkout/pull durante la explicación. Presentar el registro de construcción que vincule SHA, revisión OCI y digest; comparar digest con imageID. La cadena Pod → ReplicaSet → Deployment se comprueba en ownerReferences. El tag por sí solo no demuestra origen. Enseñar además la configuración versionada del gateway, porque está montada fuera de la imagen.

## Ensayo 1 → 2 réplicas: propuesta, no ejecutada

Usar ms-menus: GET de catálogo sin escritura. El endpoint consulta Supabase; coordinar la carga para no saturar la BD compartida.

1. Consultar HPA, Pods, metrics y quota. No iniciar si hay Pending, errores o métricas desconocidas.
2. Si ya hay una réplica y el HPA permite 1–2, no cambiar nada. El máximo actual es 3: para una demostración estrictamente 1→2, acordar un ajuste temporal a máximo 2 y registrar los valores originales. No escalar manualmente contra un HPA activo; coordinar la línea base y esperar estabilización.
3. En terminales separadas observar: get hpa ms-menus -w; get pods -l app=ms-menus -w; get events --watch. Registrar todo con timestamps y conservar eventos SuccessfulRescale, creationTimestamp y transición Ready.
4. Con autorización, ejecutar comandos-fortio.ps1 primero a 10 QPS/5 s/2 conexiones; si es estable, subir de forma gradual y medir. Los valores sugeridos en el script no garantizan escalado. No usar creación de pedidos ni pagos como carga.
5. T0: inicio efectivo de Fortio. T1: evento de escalado o lastScaleTime nuevo del HPA (distinguir tiempo del evento y momento observado). T2: transición Ready del nuevo Pod. Reportar T1−T0, T2−T1 y T2−T0; no presentar polling como precisión exacta del controlador.
6. Usar duración finita; Ctrl+C permite interrumpir. No borrar el Pod Fortio compartido sin acuerdo ni dejar procesos de carga en segundo plano.
7. Verificar descenso tras ventana scaleDown de 300 s más los tiempos de reconciliación; restaurar ajustes temporales autorizados y comprobar HPA, Ready y errores.
8. Ensayar antes del freeze, no improvisar modificaciones en la presentación. La estrategia de freeze debe permitir expresamente el ensayo de carga y escalado sin alterar imágenes/configuración congeladas.

La readiness indica que el Pod puede entrar en los endpoints del Service; no certifica todas las dependencias de negocio. El HPA decide según CPU respecto de requests (objetivo local: 70 % de 50m), no por el número de pedidos.
