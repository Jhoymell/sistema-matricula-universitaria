## Descripcion

<!-- Que cambia y por que. Enlace al requerimiento o caso de uso afectado. -->

## Modulo

- [ ] Autenticacion y usuarios (RF-1)
- [ ] Oferta academica (RF-2)
- [ ] Matricula (RF-3)
- [ ] Historial academico (RF-4)
- [ ] Reportes (RF-5)

## Lista de verificacion (revision entre pares)

- [ ] El codigo respeta la separacion por capas (presentacion / negocio / datos)
- [ ] No hay reglas de negocio en controladores ni SQL fuera de los repositorios
- [ ] Cada clase mantiene una responsabilidad unica (SRP)
- [ ] Se agregaron o actualizaron las pruebas del modulo afectado
- [ ] `npm test` pasa localmente
- [ ] No se versionan credenciales ni archivos `.env`
- [ ] Si cambia el esquema, se agrego una migracion numerada en `backend/migrations/`
