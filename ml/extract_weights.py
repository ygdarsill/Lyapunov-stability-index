import pickle
import zipfile
import io
import numpy as np

class MockTensor:
    def __init__(self, storage, storage_offset, size, stride, requires_grad, backward_hooks):
        self.storage = storage
        self.storage_offset = storage_offset
        self.size = size
        self.stride = stride
        self.requires_grad = requires_grad
        self.backward_hooks = backward_hooks
    
    def __repr__(self):
        return f"MockTensor(storage={self.storage}, offset={self.storage_offset}, size={self.size})"

class MockStorage:
    def __init__(self, *args):
        self.args = args
    def __repr__(self):
        return f"MockStorage({self.args})"

def rebuild_tensor_v2(storage, storage_offset, size, stride, requires_grad, backward_hooks):
    return MockTensor(storage, storage_offset, size, stride, requires_grad, backward_hooks)

class PTUnpickler(pickle.Unpickler):
    def persistent_load(self, pid):
        # pid shape: ('storage', MockStorage, key, location, size)
        return pid

    def find_class(self, module, name):
        if module == 'torch._utils' and name in ('_rebuild_tensor', '_rebuild_tensor_v2'):
            return rebuild_tensor_v2
        if module == 'torch' and name.endswith('Storage'):
            return MockStorage
        return super().find_class(module, name)

def main():
    pt_path = 'models/lsi_lstm.pt'
    npz_path = 'models/lsi_lstm.npz'
    
    z = zipfile.ZipFile(pt_path)
    pkl_bytes = z.read('lsi_lstm/data.pkl')
    
    f = io.BytesIO(pkl_bytes)
    unpickler = PTUnpickler(f)
    state_dict = unpickler.load()
    
    weights = {}
    for name, tensor in state_dict.items():
        # storage info is in tensor.storage
        # pid: ('storage', MockStorage, key, location, num_elements)
        pid = tensor.storage
        key = pid[2]
        
        # Read raw bytes of the storage
        raw_bytes = z.read(f'lsi_lstm/data/{key}')
        
        # Convert to numpy array
        arr = np.frombuffer(raw_bytes, dtype=np.float32)
        
        # Crop or offset if needed (offset is in elements, so multiply by 4 for float32 bytes if we slice bytes,
        # but here we can just offset on the array)
        offset = tensor.storage_offset
        size = tensor.size
        
        # Reshape to original size
        # LSTM weights in PyTorch are typically stored as 1D flat buffers and reshaped
        total_elements = np.prod(size)
        arr_cropped = arr[offset : offset + total_elements]
        arr_reshaped = arr_cropped.reshape(size)
        
        weights[name] = arr_reshaped
        print(f"Extracted {name} -> shape: {arr_reshaped.shape}, dtype: {arr_reshaped.dtype}")
        
    np.savez(npz_path, **weights)
    print(f"\n[OK] Successfully exported PyTorch model weights to {npz_path}")

if __name__ == "__main__":
    main()
