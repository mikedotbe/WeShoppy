import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { t } from '../i18n/translations';

export default function ShareListModal({
  visible,
  language = 'en',
  activeList,
  user,
  isListAdmin = false,
  isListOwner = false,
  shareEmail,
  onChangeShareEmail,
  shareAsAdmin = false,
  onToggleShareAsAdmin,
  sharedMembers = [],
  loadingMembers = false,
  onClose,
  onShareList,
  onToggleAdmin,
  onRemoveMember,
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>
            {t(language, 'shareListTitle', { name: activeList?.name || '' })}
          </Text>
          <Text style={styles.modalSub}>
            {t(language, 'sharedWithCount', {
              count: activeList?.memberUids?.length || 1,
            })}
          </Text>

          {isListAdmin && (
            <>
              <TextInput
                style={styles.authInput}
                placeholder={t(language, 'shareEmailPlaceholder')}
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                keyboardType="email-address"
                value={shareEmail}
                onChangeText={onChangeShareEmail}
              />

              {isListOwner && onToggleShareAsAdmin && (
                <TouchableOpacity
                  style={styles.adminOptionRow}
                  activeOpacity={0.7}
                  onPress={onToggleShareAsAdmin}
                >
                  <Ionicons
                    name={shareAsAdmin ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={shareAsAdmin ? '#4338CA' : '#64748B'}
                  />
                  <Text style={styles.adminOptionText}>
                    {t(language, 'coManagerBadge')}
                  </Text>
                </TouchableOpacity>
              )}

              <View style={styles.modalBtnsRight}>
                <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                  <Text style={styles.cancelBtnText}>{t(language, 'close')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.confirmBtn} onPress={onShareList}>
                  <Text style={styles.confirmBtnText}>{t(language, 'share')}</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          <View style={styles.sharedMembersDivider} />

          {loadingMembers ? (
            <ActivityIndicator
              size="small"
              color="#10B981"
              style={{ marginVertical: 10 }}
            />
          ) : (
            <ScrollView style={styles.sharedMembersList}>
              {sharedMembers.map((member) => {
                const isOwner = member.uid === activeList?.ownerUid;
                const isCoManager =
                  !isOwner && (activeList?.adminUids || []).includes(member.uid);
                const isSelf = member.uid === user?.uid;

                const canToggleAdmin = isListOwner && !isSelf;
                const canRemove =
                  (isListOwner && !isSelf) ||
                  (!isListOwner && isListAdmin && !isOwner && !isCoManager && !isSelf) ||
                  (!isListOwner && isSelf);

                return (
                  <View key={member.uid} style={styles.sharedMemberRow}>
                    <Ionicons
                      name="person-circle-outline"
                      size={20}
                      color="#64748B"
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sharedMemberEmail} numberOfLines={1}>
                        {member.email}
                      </Text>
                      {isOwner && (
                        <Text style={styles.ownerRoleText}>
                          {t(language, 'ownerBadge')}
                        </Text>
                      )}
                      {isCoManager && (
                        <Text style={styles.coManagerRoleText}>
                          {t(language, 'coManagerBadge')}
                        </Text>
                      )}
                    </View>

                    {canToggleAdmin && (
                      <TouchableOpacity
                        style={styles.roleActionBtn}
                        onPress={() => onToggleAdmin(member)}
                      >
                        <Ionicons
                          name={isCoManager ? 'shield-checkmark' : 'shield-outline'}
                          size={18}
                          color={isCoManager ? '#4338CA' : '#94A3B8'}
                        />
                      </TouchableOpacity>
                    )}

                    {canRemove && (
                      <TouchableOpacity
                        style={styles.removeMemberBtn}
                        onPress={() => onRemoveMember(member)}
                      >
                        <Ionicons
                          name={isSelf ? 'exit-outline' : 'trash-outline'}
                          size={18}
                          color="#EF4444"
                        />
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          )}

          {!isListAdmin && (
            <View style={styles.modalBtnsRight}>
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                <Text style={styles.cancelBtnText}>{t(language, 'close')}</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#0F172A', marginBottom: 10 },
  modalSub: { fontSize: 13, color: '#64748B', marginBottom: 10 },
  authInput: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    fontSize: 15,
    color: '#0F172A',
    marginBottom: 10,
  },
  adminOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
    paddingVertical: 2,
  },
  adminOptionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  modalBtnsRight: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: { paddingVertical: 10, paddingHorizontal: 12 },
  cancelBtnText: { color: '#64748B', fontWeight: '600' },
  confirmBtn: {
    backgroundColor: '#10B981',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  confirmBtnText: { color: '#FFFFFF', fontWeight: 'bold' },
  sharedMembersDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 14,
  },
  sharedMembersList: { maxHeight: 180 },
  sharedMemberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 6,
    gap: 8,
  },
  sharedMemberEmail: { fontSize: 13, color: '#0F172A', fontWeight: '500' },
  ownerRoleText: { fontSize: 11, fontWeight: '700', color: '#059669', marginTop: 1 },
  coManagerRoleText: { fontSize: 11, fontWeight: '700', color: '#4338CA', marginTop: 1 },
  roleActionBtn: { padding: 4 },
  removeMemberBtn: { padding: 4 },
});