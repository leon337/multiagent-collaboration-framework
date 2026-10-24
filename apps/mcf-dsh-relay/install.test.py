import unittest,tempfile,importlib.util,sys
from pathlib import Path
from unittest.mock import patch
class InstallLifecycle(unittest.TestCase):
 def test_rollback_then_reinstall_preserves_preexisting_profile(self):
  spec=importlib.util.spec_from_file_location('relay_install',Path(__file__).with_name('install.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
  with tempfile.TemporaryDirectory(prefix='mcf-relay-installer-test-') as temp:
   root=Path(temp);profile=root/'profile.yml';original=b'[]\n';profile.write_bytes(original)
   m.PROFILE=profile;m.STATE=root/'state'
   for args in [[],['--rollback'],[]]:
    with patch.object(sys,'argv',['install.py']+args):m.main()
   self.assertTrue(profile.read_bytes().startswith(original))
   with patch.object(sys,'argv',['install.py','--rollback']):m.main()
   self.assertEqual(profile.read_bytes(),original)
if __name__=='__main__':unittest.main()
