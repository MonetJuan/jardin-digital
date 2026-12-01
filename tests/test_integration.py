import os, tempfile, subprocess, time, unittest, urllib.request, uuid
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
BASE='http://127.0.0.1:3187'
class Integration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp=tempfile.TemporaryDirectory()
        env={**os.environ,'PORT':'3187','DATA_FILE':str(Path(cls.tmp.name)/'data.json'),'JWT_SECRET':'test-secret-not-for-production'}
        cls.server=subprocess.Popen(['node','server/index.mjs'],cwd=ROOT,env=env,stdout=subprocess.DEVNULL)
        try:
            for _ in range(50):
                try:
                    urllib.request.urlopen(BASE+'/api/health',timeout=1).close();break
                except OSError:time.sleep(.1)
            else:raise RuntimeError('No se inició la API')
            cls.pw=sync_playwright().start()
            cls.browser=cls.pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None,headless=True)
        except Exception:
            cls.server.terminate();cls.server.wait();cls.tmp.cleanup();raise
    @classmethod
    def tearDownClass(cls):
        cls.browser.close();cls.pw.stop();cls.server.terminate();cls.server.wait();cls.tmp.cleanup()
    def setUp(self):
        self.context=self.browser.new_context(viewport={'width':1280,'height':850});self.page=self.context.new_page();self.page.set_default_timeout(7000)
        self.email=f'{uuid.uuid4().hex[:12]}@example.test'
        self.page.goto(BASE)
    def tearDown(self):self.context.close()
    def capture(self,name):
        if os.getenv('CAPTURE_EVIDENCE')=='1':
            (ROOT/'evidence').mkdir(exist_ok=True)
            self.page.screenshot(path=str(ROOT/'evidence'/f'{name}.png'),full_page=True)
    def register(self):
        self.page.goto(BASE+'/#/register');self.page.get_by_label('Nombre').fill('Autora de prueba');self.page.get_by_label('Correo').fill(self.email);self.page.get_by_label('Contraseña').fill('Prueba123!')
        with self.page.expect_response(lambda r:'/api/auth/register' in r.url) as r:self.page.get_by_role('button',name='Registrarme').click()
        response=r.value;self.assertEqual(response.status,201);data=response.json();self.assertEqual(data['user']['email'],self.email);self.assertEqual(len(data['token'].split('.')),3);self.assertNotIn('password',data['user']);expect(self.page.get_by_role('heading',name='Hola, Autora de prueba')).to_be_visible();return data['token']
    def test_01_register(self):
        self.register();self.capture('02-registro-panel')
    def test_02_invalid_login(self):
        self.page.goto(BASE+'/#/login');self.page.get_by_label('Correo').fill(self.email);self.page.get_by_label('Contraseña').fill('incorrecta')
        with self.page.expect_response(lambda r:'/api/auth/login' in r.url) as r:self.page.get_by_role('button',name='Entrar').click()
        self.assertEqual(r.value.status,401);self.assertIn('message',r.value.json());expect(self.page.get_by_role('alert')).to_contain_text('Correo o contraseña incorrectos');self.capture('03-error-login')
    def test_03_protected_route(self):
        self.page.goto(BASE+'/#/panel');expect(self.page.get_by_role('heading',name='Acceso privado')).to_be_visible();response=self.context.request.get(BASE+'/api/my-posts');self.assertEqual(response.status,401);self.assertIn('message',response.json())
    def test_04_load_filter(self):
        with self.page.expect_response(lambda r:r.url.endswith('/api/posts')) as r:self.page.reload()
        self.assertEqual(r.value.status,200);posts=r.value.json()['posts'];self.assertTrue(len(posts)>=3);self.assertTrue(all({'id','title','tag','body'}<=set(p) for p in posts));expect(self.page.get_by_text('publicaciones encontradas.')).to_be_visible();self.capture('01-explorar')
        with self.page.expect_response(lambda r:'/api/posts?tag=' in r.url) as filtered:self.page.get_by_label('Filtrar por tema').select_option('Música')
        self.assertEqual(filtered.value.status,200);self.assertTrue(all(p['tag']=='Música' for p in filtered.value.json()['posts']));expect(self.page.get_by_role('heading',name='La música y el silencio')).to_be_visible();expect(self.page.get_by_role('heading',name='Aprender a mirar')).to_have_count(0)
    def test_05_create_edit_delete(self):
        token=self.register();self.page.get_by_label('Título').fill('Nota de integración');self.page.get_by_label('Contenido').fill('Texto de prueba reproducible.')
        with self.page.expect_response(lambda r:r.url.endswith('/api/posts') and r.request.method=='POST') as r:self.page.get_by_role('button',name='Publicar').click()
        self.assertEqual(r.value.status,201);post=r.value.json()['post'];self.assertEqual(post['title'],'Nota de integración');self.assertTrue(post['id']);expect(self.page.get_by_role('heading',name='Nota de integración')).to_be_visible();self.capture('04-publicacion')
        self.page.get_by_role('button',name='Editar').click();self.page.get_by_label('Título').fill('Nota revisada')
        with self.page.expect_response(lambda r:r.request.method=='PUT') as r:self.page.get_by_role('button',name='Guardar cambios').click()
        self.assertEqual(r.value.status,200);self.assertEqual(r.value.json()['post']['title'],'Nota revisada');expect(self.page.get_by_role('heading',name='Nota revisada')).to_be_visible()
        self.page.once('dialog',lambda d:d.accept())
        with self.page.expect_response(lambda r:r.request.method=='DELETE') as r:self.page.get_by_role('button',name='Eliminar').click()
        self.assertEqual(r.value.status,200);self.assertTrue(r.value.json()['deleted']);expect(self.page.get_by_role('heading',name='Nota revisada')).to_have_count(0)
        missing=self.context.request.delete(BASE+'/api/posts/'+post['id'],headers={'Authorization':'Bearer '+token});self.assertEqual(missing.status,404);self.assertIn('message',missing.json())
    def test_06_logout_and_login(self):
        self.register();self.page.get_by_role('button',name='Cerrar sesión').click();expect(self.page.get_by_role('link',name='Iniciar sesión')).to_be_visible();self.assertIsNone(self.page.evaluate("sessionStorage.getItem('garden-token')"));self.page.goto(BASE+'/#/panel');expect(self.page.get_by_role('heading',name='Acceso privado')).to_be_visible();self.page.goto(BASE+'/#/login');self.page.get_by_label('Correo').fill(self.email);self.page.get_by_label('Contraseña').fill('Prueba123!')
        with self.page.expect_response(lambda r:'/api/auth/login' in r.url) as r:self.page.get_by_role('button',name='Entrar').click()
        self.assertEqual(r.value.status,200);self.assertIn('token',r.value.json());expect(self.page.get_by_role('heading',name='Hola, Autora de prueba')).to_be_visible()
    def test_07_duplicate_registration(self):
        self.register();self.page.get_by_role('button',name='Cerrar sesión').click();self.page.goto(BASE+'/#/register');self.page.get_by_label('Nombre').fill('Otra persona');self.page.get_by_label('Correo').fill(self.email);self.page.get_by_label('Contraseña').fill('Prueba123!')
        with self.page.expect_response(lambda r:'/api/auth/register' in r.url) as r:self.page.get_by_role('button',name='Registrarme').click()
        self.assertEqual(r.value.status,409);self.assertIn('message',r.value.json());expect(self.page.get_by_role('alert')).to_contain_text('Este correo ya está registrado')
